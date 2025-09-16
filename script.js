// Import Firebase modules
import { auth, database, signInAnonymously, onAuthStateChanged, ref, push, onValue, remove, serverTimestamp } from './firebase-config.js';

// Global variables
let currentUser = null;
let posts = [];
const API_BASE = window.location.hostname === 'localhost' ? 'http://localhost:3000/api' : '/api';

// Post duration in milliseconds (24 hours)
const POST_DURATION = 24 * 60 * 60 * 1000;

// Initialize the app
document.addEventListener('DOMContentLoaded', function() {
    initializeAuth();
    setupFormHandler();
    // setupRealTimeSync is called after authentication
});

// Setup form submission
function setupFormHandler() {
    const form = document.getElementById('postForm');
    const titleInput = document.getElementById('postTitle');
    const contentInput = document.getElementById('postContent');
    const charCount = document.getElementById('charCount');
    
    // Character counter
    contentInput.addEventListener('input', function() {
        const count = this.value.length;
        charCount.textContent = count;
        charCount.style.color = count > 450 ? '#e74c3c' : count > 400 ? '#f39c12' : '#666';
    });
    
    // Form submission
    form.addEventListener('submit', function(e) {
        e.preventDefault();
        createPost();
    });
    
    // Auto-resize textarea
    contentInput.addEventListener('input', function() {
        this.style.height = 'auto';
        this.style.height = (this.scrollHeight) + 'px';
    });
}

// Setup real-time synchronization
function setupRealTimeSync() {
    if (!currentUser) return;
    
    console.log('Setting up Firebase Realtime Database sync...');
    const postsRef = ref(database, 'posts');
    
    onValue(postsRef, (snapshot) => {
        posts = []; // Clear existing posts
        
        if (snapshot.exists()) {
            const data = snapshot.val();
            
            // Convert Firebase data to array
            Object.keys(data).forEach(key => {
                const post = {
                    id: key,
                    ...data[key]
                };
                
                // Only include non-expired posts
                const expiresAt = post.expiresAt || (post.timestamp + POST_DURATION);
                if (expiresAt > Date.now()) {
                    posts.push(post);
                }
            });
            
            // Sort by timestamp (newest first)
            posts.sort((a, b) => b.timestamp - a.timestamp);
            console.log(`Loaded ${posts.length} active posts from Firebase`);
        } else {
            console.log('No posts found in Firebase');
        }
        
        console.log('Current posts:', posts); // Debug log
        displayPosts();
    }, (error) => {
        console.error('Firebase read error:', error);
        updateAuthStatus('Firebase error - using offline mode');
        initializeOfflineMode();
    });
}

// Initialize Firebase Authentication
function initializeAuth() {
    updateAuthStatus('Connecting...');
    
    onAuthStateChanged(auth, (user) => {
        if (user) {
            currentUser = user;
            updateAuthStatus('Connected anonymously', true);
            console.log('User signed in anonymously:', user.uid);
            setupRealTimeSync(); // Load posts from Firebase instead of API
        } else {
            // Sign in anonymously
            updateAuthStatus('Signing in...');
            signInAnonymously(auth)
                .then((result) => {
                    currentUser = result.user;
                    updateAuthStatus('Connected anonymously', true);
                    console.log('Signed in anonymously:', result.user.uid);
                    setupRealTimeSync(); // Load posts from Firebase instead of API
                })
                .catch((error) => {
                    console.error('Anonymous auth failed:', error);
                    updateAuthStatus('Offline mode');
                    // Fallback to localStorage mode
                    initializeOfflineMode();
                });
        }
    });
}

// Update auth status display
function updateAuthStatus(status, isConnected = false) {
    const authStatus = document.getElementById('authStatus');
    if (authStatus) {
        const statusText = authStatus.querySelector('span');
        const statusIcon = authStatus.querySelector('i');
        
        if (statusText) {
            statusText.textContent = status;
        } else {
            authStatus.innerHTML = `<i class="fas fa-circle"></i><span>${status}</span>`;
        }
        
        if (isConnected) {
            authStatus.classList.add('connected');
            const icon = authStatus.querySelector('i');
            if (icon) icon.className = 'fas fa-check-circle';
        } else {
            authStatus.classList.remove('connected');
            const icon = authStatus.querySelector('i');
            if (icon) icon.className = 'fas fa-circle';
        }
    }
}

// Fallback offline mode using localStorage
function initializeOfflineMode() {
    console.log('Running in offline mode');
    posts = JSON.parse(localStorage.getItem('campusPosts')) || [];
    displayPosts();
    setupAutoDelete();
}

// Create a new post
function createPost() {
    const title = document.getElementById('postTitle').value.trim();
    const content = document.getElementById('postContent').value.trim();
    
    if (!title || !content) {
        alert('Please fill in both title and content');
        return;
    }
    
    if (!currentUser) {
        alert('Please wait for authentication...');
        return;
    }
    
    // Create post directly in Firebase (skip API for now)
    createPostFirebase(title, content);
}

// Create post in Firebase Realtime Database
async function createPostFirebase(title, content) {
    try {
        // Add loading state
        const submitBtn = document.getElementById('submitBtn');
        const originalText = submitBtn.innerHTML;
        submitBtn.innerHTML = '<div class="loading"></div> Posting...';
        submitBtn.disabled = true;
        
        const post = {
            title: title.substring(0, 100), // Enforce max length
            content: content.substring(0, 500), // Enforce max length
            timestamp: Date.now(),
            expiresAt: Date.now() + POST_DURATION,
            anonymousUserId: currentUser.uid,
            isActive: true
        };
        
        console.log('Creating post in Firebase:', post);
        
        const postsRef = ref(database, 'posts');
        await push(postsRef, post);
        
        console.log('Post created successfully');
        clearForm();
        
        // Success animation
        submitBtn.innerHTML = '✅ Posted Successfully!';
        submitBtn.style.background = 'linear-gradient(135deg, #28a745 0%, #20c997 100%)';
        submitBtn.classList.add('success-animation');
        
        setTimeout(() => {
            submitBtn.innerHTML = originalText;
            submitBtn.style.background = '';
            submitBtn.disabled = false;
            submitBtn.classList.remove('success-animation');
        }, 3000);
        
    } catch (error) {
        console.error('Error creating post:', error);
        
        // Error state
        const submitBtn = document.getElementById('submitBtn');
        submitBtn.innerHTML = '❌ Failed to post';
        submitBtn.style.background = 'linear-gradient(135deg, #e74c3c 0%, #c0392b 100%)';
        
        setTimeout(() => {
            submitBtn.innerHTML = '📢 Post Anonymously';
            submitBtn.style.background = '';
            submitBtn.disabled = false;
        }, 3000);
        
        alert('Failed to create post. Please check your connection and try again.');
    }
}

// Create post offline (localStorage)
function createPostOffline(title, content) {
    const post = {
        id: generateId(),
        title,
        content,
        timestamp: Date.now(),
        expiresAt: Date.now() + POST_DURATION,
        anonymousUserId: currentUser?.uid || 'offline_user'
    };
    
    // Try Firebase first, fallback to localStorage
    if (currentUser && database) {
        try {
            const postsRef = ref(database, 'posts');
            push(postsRef, post);
            clearForm();
            return;
        } catch (error) {
            console.error('Firebase failed, using localStorage:', error);
        }
    }
    
    // Fallback to localStorage if Firebase is not available
    posts.unshift(post);
    savePosts();
    displayPosts();
    clearForm();
}

// Generate simple ID
function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

// Clear the form
function clearForm() {
    document.getElementById('postTitle').value = '';
    document.getElementById('postContent').value = '';
    document.getElementById('charCount').textContent = '0';
    
    // Reset textarea height
    const contentInput = document.getElementById('postContent');
    contentInput.style.height = 'auto';
}

// Display all posts
function displayPosts() {
    const container = document.getElementById('postsContainer');
    const postsCount = document.getElementById('postsCount');
    
    // Filter active posts (remove expired)
    const activePosts = posts.filter(post => {
        const expiresAt = post.expiresAt instanceof Date ? post.expiresAt.getTime() : post.expiresAt;
        return expiresAt > Date.now();
    });
    
    // Update posts count
    if (postsCount) {
        postsCount.textContent = `${activePosts.length} active ${activePosts.length === 1 ? 'post' : 'posts'}`;
    }
    
    if (activePosts.length === 0) {
        container.innerHTML = `
            <div class="no-posts">
                <i class="fas fa-comments"></i>
                <p>No posts yet. Be the first to share something with your campus community!</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = activePosts.map(post => {
        const postId = post._id || post.id;
        const canDelete = currentUser && (post.anonymousUserId === currentUser.uid);
        
        // Safety checks for post data
        const title = post.title || 'Untitled';
        const content = post.content || 'No content';
        const timestamp = post.timestamp || Date.now();
        const expiresAt = post.expiresAt || (timestamp + POST_DURATION);
        
        return `
            <div class="post">
                <div class="post-header">
                    <div class="post-title">${escapeHtml(title)}</div>
                </div>
                <div class="post-meta">
                    <span><i class="fas fa-clock"></i> ${formatTimeAgo(timestamp)}</span>
                    <span class="time-remaining">
                        <i class="fas fa-hourglass-half"></i>
                        Expires in ${formatTimeRemaining(expiresAt)}
                    </span>
                </div>
                <div class="post-content">${escapeHtml(content)}</div>
                <div class="post-actions">
                    ${canDelete ? `<button class="delete-btn" onclick="deletePost('${postId}')">
                        <i class="fas fa-trash"></i> Delete
                    </button>` : ''}
                </div>
            </div>
        `;
    }).join('');
}

// Delete a post
function deletePost(id) {
    if (confirm('Are you sure you want to delete this post?')) {
        deletePostFirebase(id);
    }
}

// Delete post from Firebase
async function deletePostFirebase(id) {
    try {
        // Check if user owns this post
        const post = posts.find(p => p.id === id);
        if (!post || post.anonymousUserId !== currentUser.uid) {
            alert('You can only delete your own posts');
            return;
        }
        
        const postRef = ref(database, `posts/${id}`);
        await remove(postRef);
        console.log('Post deleted successfully');
        
    } catch (error) {
        console.error('Error deleting post:', error);
        alert('Failed to delete post. Please try again.');
    }
}

// Save posts to localStorage (simulating database)
function savePosts() {
    localStorage.setItem('campusPosts', JSON.stringify(posts));
}

// Format time ago
function formatTimeAgo(timestamp) {
    const now = Date.now();
    const diff = now - timestamp;
    const minutes = Math.floor(diff / (1000 * 60));
    const hours = Math.floor(diff / (1000 * 60 * 60));
    
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
}

// Format time remaining
function formatTimeRemaining(expiresAt) {
    const expiry = expiresAt instanceof Date ? expiresAt.getTime() : expiresAt;
    const now = Date.now();
    const remaining = expiry - now;
    
    if (remaining <= 0) return 'Expired';
    
    const hours = Math.floor(remaining / (1000 * 60 * 60));
    const minutes = Math.floor((remaining % (1000 * 60 * 60)) / (1000 * 60));
    
    if (hours > 0) return `${hours}h ${minutes}m`;
    return `${minutes}m`;
}

// Setup auto-delete functionality (offline mode)
function setupAutoDelete() {
    // Check for expired posts every minute
    setInterval(() => {
        const initialCount = posts.length;
        posts = posts.filter(post => post.expiresAt > Date.now());
        
        if (posts.length !== initialCount) {
            savePosts();
            displayPosts();
        }
    }, 60000); // Check every minute
    
    // Update time remaining display every 30 seconds
    setInterval(() => {
        displayPosts();
    }, 30000);
}

// Escape HTML to prevent XSS
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Make functions available globally for onclick handlers
window.deletePost = deletePost;