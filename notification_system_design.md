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
