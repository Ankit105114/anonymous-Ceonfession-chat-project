# MongoDB Schema Design for Campus Anonymous Board

## Schema Overview

Our NoSQL schema is designed for an anonymous posting board with auto-expiring posts. The design prioritizes simplicity, performance, and scalability while maintaining anonymity.

## Collections Design

### 1. Posts Collection (`posts`)

**Purpose**: Store all anonymous posts with auto-expiration functionality

```json
{
  "_id": ObjectId("64f8b2a1e4b0c1234567890a"),
  "postId": "1726502400000_abc123",
  "title": "Campus WiFi Issues",
  "content": "Anyone else having trouble with WiFi in the library today? It's been really slow.",
  "timestamp": 1726502400000,
  "expiresAt": ISODate("2025-09-17T16:00:00.000Z"),
  "anonymousUserId": "anon_1726502400_xyz789",
  "tags": ["campus", "wifi", "library"],
  "isActive": true,
  "moderationStatus": "approved",
  "engagement": {
    "views": 23,
    "reports": 0
  },
  "location": {
    "building": "library",
    "campus": "main"
  }
}
```

### 2. Anonymous Users Collection (`anonymous_users`)

**Purpose**: Track anonymous sessions without storing personal information

```json
{
  "_id": ObjectId("64f8b2a1e4b0c1234567890b"),
  "anonymousUserId": "anon_1726502400_xyz789",
  "sessionId": "sess_abc123def456",
  "createdAt": ISODate("2025-09-16T16:00:00.000Z"),
  "lastActive": ISODate("2025-09-16T16:30:00.000Z"),
  "expiresAt": ISODate("2025-09-23T16:00:00.000Z"),
  "postCount": 3,
  "isBlocked": false,
  "deviceFingerprint": "hash_device_info"
}
```

### 3. Campus Metadata Collection (`campus_config`)

**Purpose**: Store application configuration and campus-specific settings

```json
{
  "_id": ObjectId("64f8b2a1e4b0c1234567890c"),
  "configType": "post_settings",
  "postExpiryHours": 24,
  "maxPostsPerUser": 10,
  "maxPostLength": 500,
  "allowedBuildings": ["library", "cafeteria", "dorms", "academic"],
  "moderationEnabled": true,
  "bannedWords": ["inappropriate", "word", "list"],
  "lastUpdated": ISODate("2025-09-16T10:00:00.000Z")
}
```

### 4. Analytics Collection (`analytics`)

**Purpose**: Track usage patterns for insights (anonymized data)

```json
{
  "_id": ObjectId("64f8b2a1e4b0c1234567890d"),
  "date": ISODate("2025-09-16T00:00:00.000Z"),
  "metrics": {
    "totalPosts": 45,
    "activePosts": 32,
    "expiredPosts": 13,
    "uniqueUsers": 28,
    "averagePostLifetime": 18.5
  },
  "buildingActivity": {
    "library": 15,
    "cafeteria": 12,
    "dorms": 18
  },
  "hourlyActivity": [2, 1, 0, 0, 1, 3, 8, 12, 15, 18, 22, 25, 20, 15, 12, 8, 6, 4, 3, 2, 2, 1, 1, 1]
}
```

## Schema Design Decisions

### 1. Denormalization Choices

**Posts Collection Denormalization:**
- ✅ **Anonymous User ID embedded**: Avoids joins for post display
- ✅ **Engagement metrics embedded**: Reduces queries for view counts
- ✅ **Location data embedded**: Campus-specific filtering without joins

**Reasoning**: Read-heavy workload benefits from denormalized data. Anonymous posts don't need complex user relationships.

### 2. Indexing Strategy

```javascript
// TTL Index for auto-expiration
db.posts.createIndex({ "expiresAt": 1 }, { expireAfterSeconds: 0 })

// Compound index for active posts by timestamp
db.posts.createIndex({ "isActive": 1, "timestamp": -1 })

// Index for location-based queries
db.posts.createIndex({ "location.building": 1, "isActive": 1 })

// Index for anonymous user lookup
db.posts.createIndex({ "anonymousUserId": 1 })

// TTL Index for anonymous users
db.anonymous_users.createIndex({ "expiresAt": 1 }, { expireAfterSeconds: 0 })
```

### 3. Real-time Data Considerations

**Change Streams for Live Updates:**
```javascript
// Monitor posts collection for real-time updates
const changeStream = db.posts.watch([
  { $match: { 
    "operationType": { $in: ["insert", "delete", "update"] },
    "fullDocument.isActive": true
  }}
]);
```

### 4. Sharding Strategy (Future Scaling)

**Shard Key**: `{ "location.campus": 1, "timestamp": 1 }`
- **Campus-based distribution**: Natural data separation
- **Time-based ordering**: Efficient range queries
- **Prevents hotspots**: Even distribution across campuses

## Data Validation Schema

```javascript
// MongoDB Schema Validation for Posts Collection
db.createCollection("posts", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["postId", "title", "content", "timestamp", "expiresAt", "anonymousUserId"],
      properties: {
        postId: { bsonType: "string" },
        title: { bsonType: "string", maxLength: 100 },
        content: { bsonType: "string", maxLength: 500 },
        timestamp: { bsonType: "long" },
        expiresAt: { bsonType: "date" },
        anonymousUserId: { bsonType: "string" },
        tags: { bsonType: "array", items: { bsonType: "string" } },
        isActive: { bsonType: "bool" },
        engagement: {
          bsonType: "object",
          properties: {
            views: { bsonType: "int", minimum: 0 },
            reports: { bsonType: "int", minimum: 0 }
          }
        }
      }
    }
  }
})
```

## Query Patterns

### Common Queries:

1. **Get Active Posts (Most Recent First)**:
```javascript
db.posts.find({ isActive: true })
  .sort({ timestamp: -1 })
  .limit(20)
```

2. **Get Posts by Building**:
```javascript
db.posts.find({ 
  "location.building": "library", 
  isActive: true 
}).sort({ timestamp: -1 })
```

3. **Cleanup Expired Posts** (Handled by TTL):
```javascript
// Automatic via TTL index
// Manual cleanup if needed:
db.posts.deleteMany({ expiresAt: { $lt: new Date() } })
```

4. **Anonymous User Post Count**:
```javascript
db.posts.countDocuments({ 
  anonymousUserId: "anon_123", 
  isActive: true 
})
```

This schema design supports the anonymous posting board requirements while providing scalability for future campus-wide deployment.