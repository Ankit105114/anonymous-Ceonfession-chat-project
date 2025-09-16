# Campus Anonymous Board - Setup Guide

## Quick Start

### 1. Clone and Install
```bash
git clone <repository>
cd nosql-assignment
npm install
```

### 2. Configure MongoDB
1. Create MongoDB Atlas account
2. Create cluster and database
3. Copy connection string
4. Create `.env` file from `.env.example`
5. Update `MONGODB_URI` in `.env`

### 3. Configure Firebase
1. Create Firebase project at https://console.firebase.google.com
2. Enable Authentication > Anonymous sign-in
3. Enable Realtime Database
4. Enable Hosting
5. Get config from Project Settings > General > Your apps
6. Update `firebase-config.js` with your config

### 4. Install Firebase CLI
```bash
npm install -g firebase-tools
firebase login
firebase init
```

### 5. Deploy
```bash
# Deploy backend (if using Firebase Functions)
firebase deploy --only functions

# Deploy frontend
firebase deploy --only hosting

# Deploy database rules
firebase deploy --only database
```

## Development

### Local Development:
```bash
# Start MongoDB backend
npm run server

# Start frontend (in another terminal)
npm run dev
```

### Production Deployment:
```bash
npm run deploy
```

## Features Checklist

✅ **MongoDB Schema** - Designed with 4 collections  
✅ **Firebase Auth** - Anonymous authentication  
✅ **Realtime DB** - Live post updates  
✅ **Auto-expiration** - TTL indexes in MongoDB  
✅ **CRUD Operations** - Full API implementation  
✅ **Firebase Hosting** - Production deployment  
✅ **Responsive UI** - Mobile-friendly design  
✅ **Offline Fallback** - localStorage backup  

## Assignment Compliance

**Phase 3: Data Model & Explanation** ✅
- MongoDB schema with 4 collections
- Sample JSON documents
- Denormalization strategy explained
- TTL and indexing strategy

**Phase 4: Prototype Functionality** ✅
- Firebase Auth (anonymous)
- MongoDB CRUD operations
- Firebase Realtime Database
- Firebase Hosting deployment
- Analytics dashboard ready

## Next Steps

1. **Survey Integration**: Add survey data collection
2. **Case Study**: Document campus process findings
3. **Analytics Dashboard**: Implement metrics visualization
4. **Campus Integration**: Add building/location features