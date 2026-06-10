export interface Notification {
  ID: string;
  Type: string;
  Message: string;
  Timestamp: string;
}

const TYPE_WEIGHTS: Record<string, number> = {
  Placement: 3,
  Result: 2,
  Event: 1
};

/**
 * Get numerical priority weight of a notification type.
 */
export function getPriorityWeight(type: string): number {
  // Normalize casing just in case
  const normalizedType = type.charAt(0).toUpperCase() + type.slice(1).toLowerCase();
  return TYPE_WEIGHTS[normalizedType] || 0;
}

/**
 * Sort notifications: Primary by weight (Placement > Result > Event), Secondary by recency.
 */
export function sortNotificationsByPriority(notifications: Notification[]): Notification[] {
  return [...notifications].sort((a, b) => {
    const weightA = getPriorityWeight(a.Type);
    const weightB = getPriorityWeight(b.Type);

    if (weightA !== weightB) {
      return weightB - weightA; // Higher weight first (descending)
    }

    // Convert "YYYY-MM-DD HH:MM:SS" to parseable date format
    const timeA = new Date(a.Timestamp.replace(" ", "T")).getTime();
    const timeB = new Date(b.Timestamp.replace(" ", "T")).getTime();
    
    // Safely check for NaN timestamps (invalid dates)
    const validTimeA = isNaN(timeA) ? 0 : timeA;
    const validTimeB = isNaN(timeB) ? 0 : timeB;

    return validTimeB - validTimeA; // Newer timestamp first (descending)
  });
}

/**
 * Get top N priority notifications.
 */
export function getTopNPriority(notifications: Notification[], n: number = 10): Notification[] {
  const sorted = sortNotificationsByPriority(notifications);
  return sorted.slice(0, n);
}
