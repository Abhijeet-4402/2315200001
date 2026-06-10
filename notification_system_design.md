# Campus Notification System Design

---

# Stage 1: API Design & Real-Time Protocol Contract

### Core Actions
The notification platform supports:
1. **Fetching Notifications**: Retrieve notifications for a logged-in student (with support for pagination, limits, and type filtering).
2. **Marking Notification as Read**: Mark a specific notification or all notifications as read.
3. **Real-time Notifications**: Real-time push updates from server to client.

---

### REST API Endpoints

#### 1. Fetch Notifications
* **Endpoint**: `GET /api/notifications`
* **Headers**:
  * `Authorization: Bearer <token>`
  * `Content-Type: application/json`
* **Query Parameters**:
  * `limit` (integer, default: `10`): Number of notifications to fetch.
  * `page` (integer, default: `1`): Page number for pagination.
  * `notification_type` (string, optional: `Event | Result | Placement`): Filter by type.
* **Response (Status 200 OK)**:
  ```json
  {
    "success": true,
    "page": 1,
    "limit": 10,
    "total": 120,
    "notifications": [
      {
        "id": "d146095a-0d86-4a34-9e69-3900a14576bc",
        "type": "Result",
        "message": "Mid-semester examination results are out.",
        "timestamp": "2026-06-10 11:15:30",
        "isRead": false
      },
      {
        "id": "b283218f-ea5a-4b7c-93a9-1f2f240d64b0",
        "type": "Placement",
        "message": "CSX Corporation hiring drive starts tomorrow.",
        "timestamp": "2026-06-10 11:10:18",
        "isRead": true
      }
    ]
  }
  ```

#### 2. Mark Notification as Read
* **Endpoint**: `PATCH /api/notifications/:id/read`
* **Headers**:
  * `Authorization: Bearer <token>`
  * `Content-Type: application/json`
* **Response (Status 200 OK)**:
  ```json
  {
    "success": true,
    "message": "Notification marked as read successfully",
    "notificationId": "d146095a-0d86-4a34-9e69-3900a14576bc"
  }
  ```

---

### Real-Time Notification Mechanism (Server-Sent Events)

For real-time delivery, **Server-Sent Events (SSE)** is chosen over WebSockets. 
* **Why SSE?**
  - **Unidirectional**: Notifications flow purely from server to client; SSE is lightweight and built for this. WebSockets add unnecessary overhead for bidirectional communication.
  - **Native HTTP**: SSE runs over standard HTTP/2, automatically supporting reconnection, event IDs, and firewall traversal without extra configuration.

#### SSE Endpoint Contract
* **Endpoint**: `GET /api/notifications/stream`
* **Headers**:
  * `Authorization: Bearer <token>`
  * `Accept: text/event-stream`
  * `Cache-Control: no-cache`
  * `Connection: keep-alive`
* **Stream Payload Format (text/event-stream)**:
  ```http
  event: notification
  data: {"id": "ea836726-c25e-4f21-a72f-544a6af8a37f", "type": "Result", "message": "Project review scores uploaded.", "timestamp": "2026-06-10 11:45:00", "isRead": false}
  ```

---

# Stage 2: Database Schema & Scaling

### Database Recommendation
We suggest a relational database, specifically **PostgreSQL**, for the following reasons:
1. **Strong Consistency**: Read/unread states require strict transactional consistency.
2. **Complex Queries**: Fetching, filtering by type, and ordering by timestamp are highly optimized in relational engines using multi-column indexes.
3. **Structured Schema**: The notifications dataset is highly structured with defined relations (each notification maps to a student).

---

### Database Schema Design (SQL)

```sql
-- Students Table
CREATE TABLE students (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    roll_no VARCHAR(50) UNIQUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Notification Types Enum
CREATE TYPE notification_type AS ENUM ('Event', 'Result', 'Placement');

-- Notifications Table
CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    type notification_type NOT NULL,
    message TEXT NOT NULL,
    is_read BOOLEAN DEFAULT FALSE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Indexing for core queries
CREATE INDEX idx_notifications_student_unread 
ON notifications(student_id, is_read, created_at DESC);
```

---

### Scale Implications & Solutions (High-Volume Data)

As notifications grow into millions:
1. **Read/Write Bottlenecks**: Writing thousands of notifications simultaneously blocks reads.
   * *Solution*: **Read/Write Splitting** — Use a Primary database for writes and multiple Read Replicas for serving API queries.
2. **Table Bloat & Slow Indexes**: Index sizes exceed memory, slowing down lookups.
   * *Solution*: **Table Partitioning** — Partition the `notifications` table by `created_at` (e.g., monthly partitions) or by hash of `student_id`. Old partitions can be archived to cold storage.
3. **Caching**: Checking the database on every page load wastes resources.
   * *Solution*: **Redis Cache** — Store the count of unread notifications and the first page of notifications in Redis. Invalidate the cache when a new notification is created.

---

### Database Queries

#### Fetch Unread Notifications (SQL)
```sql
SELECT id, type, message, created_at 
FROM notifications 
WHERE student_id = 1042 AND is_read = FALSE 
ORDER BY created_at DESC;
```

#### Mark Notification as Read (SQL)
```sql
UPDATE notifications 
SET is_read = TRUE 
WHERE id = 'd146095a-0d86-4a34-9e69-3900a14576bc' AND student_id = 1042;
```

---

# Stage 3: Query Optimization Analysis

### Query Under Analysis
```sql
SELECT * FROM notifications 
WHERE studentID = 1042 AND isRead = false 
ORDER BY createdAt ASC;
```

### Analysis
1. **Is the query accurate?**
   * Yes, it is syntactically accurate. However, using `SELECT *` is discouraged in production. Only required columns (e.g., `id`, `type`, `message`, `createdAt`) should be fetched to save network bandwidth and database memory.
2. **Why is it slow?**
   * Without a dedicated index, PostgreSQL/MySQL must run a **Full Table Scan (Sequential Scan)**, scanning all 5,000,000 records to find matching rows for `studentID = 1042` and `isRead = false`.
   * Furthermore, because it requests `ORDER BY createdAt ASC`, the database must perform an in-memory or on-disk **Filesort** on the filtered records, which degrades performance when the matching set is large.

### Recommendations & Computation Cost
We will replace the sequential scan with an index scan by creating a **Composite Index**:
```sql
CREATE INDEX idx_notifications_query 
ON notifications(studentID, isRead, createdAt ASC);
```

* **Why this index?**
  - The database can perform an exact index lookup on the equality conditions (`studentID` and `isRead`) in $O(\log N)$ time.
  - Since `createdAt ASC` is the third column in the index, the filtered rows are already stored in sorted order. The database reads them sequentially without executing a sorting step.
* **Computation Cost comparison**:
  - *Before Index*: $O(N)$ full table scan + $O(K \log K)$ sorting cost (where $N = 5,000,000$, and $K$ is matched rows).
  - *After Index*: $O(\log N + K)$ index seek and sequential fetch (where $K$ is the unread count, typically $\le 20$).

### Advice Evaluation: "Add indexes on every column to be safe"
* **Is this advice effective?** No, it is highly counter-productive.
* **Why?**
  1. **Write Overhead**: Every write (INSERT, UPDATE, DELETE) requires updating all index trees. Adding indexes on all columns drastically slows down insertion.
  2. **Storage and RAM Exhaustion**: Indexes consume disk space. If indexes are larger than the available RAM cache (Buffer Pool), it leads to page thrashing (constant reading/writing to disk), destroying read performance.
  3. **Optimizer Confusion**: Too many indexes can cause the query planner to choose sub-optimal index intersection paths instead of a clean composite index.

### Query: Find all students who got a Placement notification in the last 7 days
```sql
SELECT DISTINCT studentID 
FROM notifications 
WHERE notificationType = 'Placement' 
  AND createdAt >= NOW() - INTERVAL '7 days';
```

---

# Stage 4: Page Load Optimization Strategy

### Proposed Solutions & Tradeoffs

#### 1. Redis Caching (Recommended)
* **Strategy**: Cache the first page of notifications and the total unread count in a Redis hash.
* **Tradeoffs**:
  * *Pros*: Extremely low latency ($< 2\text{ ms}$). Relieves DB of repetitive reads.
  * *Cons*: Requires invalidation logic. On a new notification, the cache must be updated/purged.

#### 2. Service Worker & Local Browser Cache
* **Strategy**: Use browser LocalStorage/IndexedDB to cache notifications locally. Service worker fetches only new notifications using a `since_timestamp` query parameter.
* **Tradeoffs**:
  * *Pros*: Zero network traffic on page reload. Offline capability.
  * *Cons*: Can lead to stale data if cache updates fail. Requires state reconciliation.

#### 3. Read Replicas (Infrastructure Level)
* **Strategy**: Redirect all `GET` request traffic to read replicas, keeping the write database free for inserts.
* **Tradeoffs**:
  * *Pros*: Highly scalable; separates concerns.
  * *Cons*: Eventual consistency lag. A student might mark a notification as read, but see it as unread for a few milliseconds if the replica hasn't synced.

---

# Stage 5: High-Throughput Notification Dispatch (Notify All)

### Shortcomings of the Synchronous Loop

```javascript
function notify_all(student_ids: array, message: string):
  for student_id in student_ids:
    send_email(student_id, message) # calls Email API
    save_to_db(student_id, message) # DB insert
    push_to_app(student_id, message) # implementation is based on real-time mechanism
```

1. **Synchronous Blocking / Timeout**: If each loop iteration takes $100\text{ ms}$ (due to network latency for the external Email API), notifying 50,000 students will take $5,000\text{ seconds}$ ($\approx 1.4\text{ hours}$). The API request initiating this call will timeout long before completion, blocking the server event loop.
2. **No Fault Tolerance / Recovery**: If the process crashes midway (e.g. at student 24,500), there is no state recovery. We do not know who received it and who did not, resulting in duplicated or missed notifications.
3. **Rate Limiting**: Sending 50,000 concurrent requests to an external Email API will trigger strict rate limiting, causing most API calls to fail.
4. **DB Connection Exhaustion**: Opening a transaction per loop iteration or maintaining a massive open query will exhaust the database connection pool.

---

### Handling the Midway Failure of 200 Emails
* **Immediate response**: The system should not crash or stop. We must catch failures individually, log them, and push them to a **Retry Queue** with exponential backoff.
* **Database / Email coupling**: **They must NOT happen together**. Sending emails is an asynchronous, external network call that is highly error-prone. Database insertion is fast and local. If they are coupled in a single transaction, a failed email will rollback the database insert, or a slow email will hold the DB transaction open, blocking database resources.

---

### Redesigned Asynchronous Architecture

We will use a **Message Queue / Task Queue** (like BullMQ with Redis, or RabbitMQ) to handle dispatching.

```mermaid
sequenceDiagram
    participant Admin as HR Portal
    participant API as API Server
    participant Queue as Redis Queue (BullMQ)
    participant Worker as Worker Pool
    participant DB as Database
    participant Email as Email Service (SMTP)
    participant Push as SSE Push Service

    Admin->>API: POST /api/notify-all (Message)
    API->>Queue: Push Job "NotifyAll" (Message, StudentIDs)
    API-->>Admin: Response: 202 Accepted (Job ID)
    
    loop Process Job Chunk
        Queue->>Worker: Pull next chunk of StudentIDs
        Worker->>DB: Bulk insert notifications (Fast)
        Worker->>Push: Push real-time event to SSE
        Worker->>Queue: Enqueue individual email tasks
    end

    loop Email Worker
        Queue->>Worker: Pull Email task (StudentID)
        Worker->>Email: Call Email API
        alt Success
            Worker->>Queue: Complete job
        else Failure
            Worker->>Queue: Retry with Exponential Backoff
        end
    end
```

### Revised Architecture Pseudocode

```javascript
// 1. Controller: Enqueues the job and returns immediately
async function notifyAllController(req, res) {
  const { message } = req.body;
  
  // Log request using logging middleware
  Log("backend", "info", "controller", "NotifyAll request received");

  // Push job to BullMQ queue
  const job = await notificationQueue.add("notify-all", { message });

  // Return 202 Accepted immediately
  return res.status(202).json({
    success: true,
    message: "Broadcast notification queued successfully",
    jobId: job.id
  });
}

// 2. Queue Worker: Processes the broadcast
async function processBroadcastJob(job) {
  const { message } = job.data;
  
  try {
    // 1. Fetch all student IDs in batches/chunks to avoid loading 50k items in memory
    const batchSize = 1000;
    let offset = 0;
    
    while (true) {
      const students = await db.getStudentBatch(batchSize, offset);
      if (students.length === 0) break;
      
      const studentIds = students.map(s => s.id);
      
      // 2. Bulk Insert to DB (1 single fast insert query)
      await db.bulkInsertNotifications(studentIds, message);
      
      // 3. Trigger SSE pushes in batch
      await realTimePush.broadcast(studentIds, message);
      
      // 4. Enqueue separate email jobs for parallel async execution
      const emailJobs = students.map(student => ({
        name: "send-email",
        data: { email: student.email, message }
      }));
      await emailQueue.addBulk(emailJobs);
      
      offset += batchSize;
    }
    
    Log("backend", "info", "cron_job", "Broadcast job completed successfully");
  } catch (error) {
    Log("backend", "error", "cron_job", `Broadcast failed: ${error.message}`);
    throw error; // Re-triggers queue retry if configured
  }
}

// 3. Email Worker: Sends individual emails with fault tolerance
async function processEmailJob(job) {
  const { email, message } = job.data;
  
  try {
    await emailClient.send({
      to: email,
      subject: "New Campus Update",
      body: message
    });
  } catch (error) {
    Log("backend", "warn", "service", `Email failed to ${email}. Retrying...`);
    // BullMQ automatically handles retries with backoff if configured:
    // { attempts: 5, backoff: { type: 'exponential', delay: 2000 } }
    throw error; 
  }
}
```
