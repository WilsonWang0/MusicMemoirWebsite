
const express = require('express');
const session = require('express-session');
const path = require('path');
const connectDB = require('./db');
const User = require('./models/User');
const Memoir = require('./models/Memoir');
const Friend = require('./models/Friend');
const SharedMemoir = require('./models/SharedMemoir');
const ChatGroup = require('./models/ChatGroup');
const Message = require('./models/Message');

// Connect to MongoDB
connectDB();

const app = express();
const PORT = process.env.PORT || 3000;

// Debug: Log directories
console.log('Current directory:', __dirname);
console.log('Views directory:', path.join(__dirname, 'views'));
try {
  console.log('Files in views directory:', require('fs').readdirSync(path.join(__dirname, 'views')));
} catch (err) {
  console.error('Error reading views directory:', err);
}

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(session({
  secret: 'travel_memoirs_secret_key',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 24 * 60 * 60 * 1000 } // 24 hours
}));

// Set view engine and views directory explicitly
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'ejs');

// Middleware to check if user is authenticated
const isAuthenticated = (req, res, next) => {
  if (req.session.user) {
    return next();
  }
  res.redirect('/login');
};







// Spotify API
// const spotifyApi = require('./creative-project-creative-project-522054/spotifyConfig');
const spotifyApi = require('./spotifyConfig');
const Music = require('./models/Music');
const SharedMusic = require('./models/SharedMusic');

// Spotify login route
app.get('/spotify/login', (req, res) => {
  const scopes = ['user-read-private', 'user-read-email', 'user-library-read'];
  const state = 'some-state-of-my-choice';
  
  // Store user ID in state to link Spotify with user
  req.session.spotifyState = state;
  
  const authorizeURL = spotifyApi.createAuthorizeURL(scopes, state);
  res.redirect(authorizeURL);
});

// Spotify callback route
app.get('/callback', async (req, res) => {
  const { code, state } = req.query;
  
  // Verify state matches to prevent CSRF attacks
  if (state !== req.session.spotifyState) {
    return res.redirect('/dashboard?error=spotify_state_mismatch');
  }
  
  try {
    const data = await spotifyApi.authorizationCodeGrant(code);
    
    // Store tokens in session
    req.session.spotifyAccessToken = data.body.access_token;
    req.session.spotifyRefreshToken = data.body.refresh_token;
    req.session.spotifyExpiresAt = Date.now() + (data.body.expires_in * 1000);
    
    // Set tokens on API object
    spotifyApi.setAccessToken(data.body.access_token);
    spotifyApi.setRefreshToken(data.body.refresh_token);
    
    // Redirect to dashboard with success message
    res.redirect('/dashboard?spotify=connected');
  } catch (error) {
    console.error('Error during Spotify callback:', error);
    res.redirect('/dashboard?error=spotify_auth_failed');
  }
});

// Helper middleware to refresh token if needed
const refreshSpotifyToken = async (req, res, next) => {
  if (!req.session.spotifyAccessToken) {
    return next();
  }
  
  // Check if token is expired or about to expire
  if (Date.now() > req.session.spotifyExpiresAt - 60000) {
    try {
      spotifyApi.setAccessToken(req.session.spotifyAccessToken);
      spotifyApi.setRefreshToken(req.session.spotifyRefreshToken);
      
      const data = await spotifyApi.refreshAccessToken();
      
      // Update tokens in session
      req.session.spotifyAccessToken = data.body.access_token;
      req.session.spotifyExpiresAt = Date.now() + (data.body.expires_in * 1000);
      
      // Update API object
      spotifyApi.setAccessToken(data.body.access_token);
    } catch (error) {
      console.error('Error refreshing Spotify token:', error);
    }
  }
  
  next();
};

// Add this middleware before routes that need Spotify
app.use(refreshSpotifyToken);










// Routes
app.get('/', (req, res) => {
  if (req.session.user) {
    return res.redirect('/dashboard');
  }
  res.redirect('/login');
});

// Registration routes
app.get('/register', (req, res) => {
  res.render('register', { error: null, success: null });
});

app.post('/register', async (req, res) => {
  try {
    const { username, email, password, confirmPassword } = req.body;
    
    // Validation
    if (password !== confirmPassword) {
      return res.render('register', { error: 'Passwords do not match', success: null });
    }
    
    // Check if user already exists
    const existingUser = await User.findOne({ 
      $or: [{ username }, { email }]
    });
    
    if (existingUser) {
      return res.render('register', { 
        error: 'Username or email already exists', 
        success: null 
      });
    }
    
    // Create new user
    const newUser = new User({
      username,
      email,
      password
    });
    
    await newUser.save();
    res.render('register', { 
      error: null, 
      success: 'Registration successful! You can now login.' 
    });
    
  } catch (error) {
    console.error(error);
    res.render('register', { 
      error: 'Registration failed. Please try again.', 
      success: null 
    });
  }
});

// Login routes
app.get('/login', (req, res) => {
  res.render('login', { error: null });
});

app.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    
    // Find user
    const user = await User.findOne({ username });
    if (!user) {
      return res.render('login', { error: 'Invalid username or password' });
    }
    
    // Verify password
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.render('login', { error: 'Invalid username or password' });
    }
    
    // Set session
    req.session.user = {
      id: user._id,
      username: user.username,
      email: user.email
    };
    
    res.redirect('/dashboard');
    
  } catch (error) {
    console.error(error);
    res.render('login', { error: 'Login failed. Please try again.' });
  }
});


// In your dashboard route
app.get('/dashboard', isAuthenticated, async (req, res) => {
  try {
    const user = await User.findById(req.session.user.id);
    if (!user) {
      req.session.destroy();
      return res.redirect('/login');
    }
    
    // Pass the session along with the user to the template
    res.render('dashboard', { 
      user,
      session: req.session // Pass the session object
    });
  } catch (error) {
    console.error('Error in dashboard route:', error);
    res.redirect('/login');
  }
});


app.get('/test', (req, res) => {
  res.render('dashboard', { 
    user: { username: 'Test User', email: 'test@example.com' },
    session: req.session // Pass the session object
  });
});

// Logout route
app.get('/logout', (req, res) => {
  req.session.destroy();
  res.redirect('/login');
});

// API Routes for Memoirs
// Get all memoirs for logged in user
app.get('/api/memoirs', isAuthenticated, async (req, res) => {
  try {
    const memoirs = await Memoir.find({ userId: req.session.user.id });
    res.json(memoirs);
  } catch (error) {
    console.error('Error fetching memoirs:', error);
    res.status(500).json({ error: 'Failed to fetch memoirs' });
  }
});

// Create or update a memoir
app.post('/api/memoirs', isAuthenticated, async (req, res) => {
  try {
    const { _id, lat, lng, time, title, story } = req.body;
    
    let memoir;
    
    if (_id) {
      // Update existing memoir
      memoir = await Memoir.findOneAndUpdate(
        { _id, userId: req.session.user.id },
        { lat, lng, time, title, story },
        { new: true }
      );
      
      if (!memoir) {
        return res.status(404).json({ error: 'Memoir not found or unauthorized' });
      }
    } else {
      // Create new memoir
      memoir = new Memoir({
        userId: req.session.user.id,
        lat,
        lng,
        time,
        title,
        story
      });
      
      await memoir.save();
    }
    
    res.json(memoir);
  } catch (error) {
    console.error('Error saving memoir:', error);
    res.status(500).json({ error: 'Failed to save memoir' });
  }
});

// Delete a memoir
app.delete('/api/memoirs/:id', isAuthenticated, async (req, res) => {
  try {
    const result = await Memoir.findOneAndDelete({
      _id: req.params.id,
      userId: req.session.user.id
    });
    
    if (!result) {
      return res.status(404).json({ error: 'Memoir not found or unauthorized' });
    }
    
    res.json({ message: 'Memoir deleted successfully' });
  } catch (error) {
    console.error('Error deleting memoir:', error);
    res.status(500).json({ error: 'Failed to delete memoir' });
  }
});

// ----- FRIENDS API ROUTES -----

// Get all friends (including pending)
app.get('/api/friends', isAuthenticated, async (req, res) => {
  try {
    // Find friends where user is either the sender or receiver
    const sentRequests = await Friend.find({ user: req.session.user.id })
      .populate('friend', 'username email');
    
    const receivedRequests = await Friend.find({ friend: req.session.user.id })
      .populate('user', 'username email');
    
    res.json({
      sent: sentRequests,
      received: receivedRequests
    });
  } catch (error) {
    console.error('Error fetching friends:', error);
    res.status(500).json({ error: 'Failed to fetch friends' });
  }
});

// Search users to add as friends
app.get('/api/users/search', isAuthenticated, async (req, res) => {
  try {
    const { query } = req.query;
    
    if (!query || query.trim().length < 2) {
      return res.json([]);
    }
    
    const users = await User.find({
      _id: { $ne: req.session.user.id }, // Exclude current user
      username: { $regex: query, $options: 'i' } // Case-insensitive search
    })
    .select('username email')
    .limit(10);
    
    res.json(users);
  } catch (error) {
    console.error('Error searching users:', error);
    res.status(500).json({ error: 'Failed to search users' });
  }
});

// Send friend request
app.post('/api/friends/request', isAuthenticated, async (req, res) => {
  try {
    const { friendId } = req.body;
    
    // Validate friend exists
    const friendUser = await User.findById(friendId);
    if (!friendUser) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    // Check if already friends or request pending
    const existingFriendship = await Friend.findOne({
      $or: [
        { user: req.session.user.id, friend: friendId },
        { user: friendId, friend: req.session.user.id }
      ]
    });
    
    if (existingFriendship) {
      return res.status(400).json({ error: 'Friend request already exists' });
    }
    
    // Create new friend request
    const newFriendRequest = new Friend({
      user: req.session.user.id,
      friend: friendId,
      status: 'pending'
    });
    
    await newFriendRequest.save();
    
    res.json(newFriendRequest);
  } catch (error) {
    console.error('Error sending friend request:', error);
    res.status(500).json({ error: 'Failed to send friend request' });
  }
});

// Accept friend request
app.put('/api/friends/accept/:requestId', isAuthenticated, async (req, res) => {
  try {
    const { requestId } = req.params;
    
    // Find the request
    const friendRequest = await Friend.findById(requestId);
    
    if (!friendRequest) {
      return res.status(404).json({ error: 'Friend request not found' });
    }
    
    // Verify the request was sent to current user
    if (friendRequest.friend.toString() !== req.session.user.id) {
      return res.status(403).json({ error: 'Not authorized to accept this request' });
    }
    
    // Update status to accepted
    friendRequest.status = 'accepted';
    await friendRequest.save();
    
    res.json(friendRequest);
  } catch (error) {
    console.error('Error accepting friend request:', error);
    res.status(500).json({ error: 'Failed to accept friend request' });
  }
});

// Decline friend request
app.put('/api/friends/decline/:requestId', isAuthenticated, async (req, res) => {
  try {
    const { requestId } = req.params;
    
    // Find the request
    const friendRequest = await Friend.findById(requestId);
    
    if (!friendRequest) {
      return res.status(404).json({ error: 'Friend request not found' });
    }
    
    // Verify the request was sent to current user
    if (friendRequest.friend.toString() !== req.session.user.id) {
      return res.status(403).json({ error: 'Not authorized to decline this request' });
    }
    
    // Update status to declined
    friendRequest.status = 'declined';
    await friendRequest.save();
    
    res.json(friendRequest);
  } catch (error) {
    console.error('Error declining friend request:', error);
    res.status(500).json({ error: 'Failed to decline friend request' });
  }
});

// Remove friend
app.delete('/api/friends/:friendshipId', isAuthenticated, async (req, res) => {
  try {
    const { friendshipId } = req.params;
    
    // Find the friendship
    const friendship = await Friend.findById(friendshipId);
    
    if (!friendship) {
      return res.status(404).json({ error: 'Friendship not found' });
    }
    
    // Verify user is part of this friendship
    if (friendship.user.toString() !== req.session.user.id && 
        friendship.friend.toString() !== req.session.user.id) {
      return res.status(403).json({ error: 'Not authorized to remove this friendship' });
    }
    
    // Delete the friendship
    await Friend.findByIdAndDelete(friendshipId);
    
    res.json({ message: 'Friendship removed successfully' });
  } catch (error) {
    console.error('Error removing friendship:', error);
    res.status(500).json({ error: 'Failed to remove friendship' });
  }
});

// ----- SHARED MEMOIRS API ROUTES -----

// Get memoirs shared with me
app.get('/api/memoirs/shared', isAuthenticated, async (req, res) => {
  try {
    const sharedWithMe = await SharedMemoir.find({ 
      sharedWith: req.session.user.id 
    })
    .populate({
      path: 'memoirId',
      model: 'Memoir'
    })
    .populate({
      path: 'sharedBy',
      model: 'User',
      select: 'username email'
    });
    
    res.json(sharedWithMe);
  } catch (error) {
    console.error('Error fetching shared memoirs:', error);
    res.status(500).json({ error: 'Failed to fetch shared memoirs' });
  }
});

// Share a memoir with a friend
app.post('/api/memoirs/share', isAuthenticated, async (req, res) => {
  try {
    const { memoirId, friendId } = req.body;
    
    // Validate memoir exists and belongs to user
    const memoir = await Memoir.findOne({ 
      _id: memoirId,
      userId: req.session.user.id
    });
    
    if (!memoir) {
      return res.status(404).json({ error: 'Memoir not found or not owned by you' });
    }
    
    // Validate friend exists and is actually a friend
    const friendship = await Friend.findOne({
      $or: [
        { user: req.session.user.id, friend: friendId, status: 'accepted' },
        { user: friendId, friend: req.session.user.id, status: 'accepted' }
      ]
    });
    
    if (!friendship) {
      return res.status(400).json({ error: 'User is not in your friends list' });
    }
    
    // Check if already shared
    const existingShare = await SharedMemoir.findOne({
      memoirId,
      sharedWith: friendId,
      sharedBy: req.session.user.id
    });
    
    if (existingShare) {
      return res.status(400).json({ error: 'Memoir already shared with this friend' });
    }
    
    // Create new share
    const newShare = new SharedMemoir({
      memoirId,
      sharedBy: req.session.user.id,
      sharedWith: friendId
    });
    
    await newShare.save();
    
    res.json(newShare);
  } catch (error) {
    console.error('Error sharing memoir:', error);
    res.status(500).json({ error: 'Failed to share memoir' });
  }
});

// Remove a shared memoir
app.delete('/api/memoirs/share/:shareId', isAuthenticated, async (req, res) => {
  try {
    const { shareId } = req.params;
    
    // Find the share
    const share = await SharedMemoir.findById(shareId);
    
    if (!share) {
      return res.status(404).json({ error: 'Shared memoir not found' });
    }
    
    // Verify user is either the sharer or recipient
    if (share.sharedBy.toString() !== req.session.user.id && 
        share.sharedWith.toString() !== req.session.user.id) {
      return res.status(403).json({ error: 'Not authorized to remove this share' });
    }
    
    // Delete the share
    await SharedMemoir.findByIdAndDelete(shareId);
    
    res.json({ message: 'Shared memoir removed successfully' });
  } catch (error) {
    console.error('Error removing shared memoir:', error);
    res.status(500).json({ error: 'Failed to remove shared memoir' });
  }
});

// ----- CHAT GROUP API ROUTES -----

// Get my chat groups
app.get('/api/chat/groups', isAuthenticated, async (req, res) => {
  try {
    const groups = await ChatGroup.find({
      members: req.session.user.id
    })
    .populate('creator', 'username')
    .populate('members', 'username');
    
    res.json(groups);
  } catch (error) {
    console.error('Error fetching chat groups:', error);
    res.status(500).json({ error: 'Failed to fetch chat groups' });
  }
});

// Create a new chat group
app.post('/api/chat/groups', isAuthenticated, async (req, res) => {
  try {
    const { name, memberIds } = req.body;
    
    // Validate members are friends
    for (const memberId of memberIds) {
      const friendship = await Friend.findOne({
        $or: [
          { user: req.session.user.id, friend: memberId, status: 'accepted' },
          { user: memberId, friend: req.session.user.id, status: 'accepted' }
        ]
      });
      
      if (!friendship) {
        return res.status(400).json({ error: `User with ID ${memberId} is not in your friends list` });
      }
    }
    
    // Create new group with creator and members
    const newGroup = new ChatGroup({
      name,
      creator: req.session.user.id,
      members: [req.session.user.id, ...memberIds]
    });
    
    await newGroup.save();
    
    // Populate creator and members for response
    await newGroup.populate('creator', 'username');
    await newGroup.populate('members', 'username');
    
    res.json(newGroup);
  } catch (error) {
    console.error('Error creating chat group:', error);
    res.status(500).json({ error: 'Failed to create chat group' });
  }
});

// Get messages for a chat group
app.get('/api/chat/groups/:groupId/messages', isAuthenticated, async (req, res) => {
  try {
    const { groupId } = req.params;
    
    // Verify user is a member of this group
    const group = await ChatGroup.findOne({
      _id: groupId,
      members: req.session.user.id
    });
    
    if (!group) {
      return res.status(403).json({ error: 'Not authorized to access this chat group' });
    }
    
    // Get messages
    const messages = await Message.find({ chatGroup: groupId })
      .populate('sender', 'username')
      .sort({ sentAt: 1 });
    
    res.json(messages);
  } catch (error) {
    console.error('Error fetching messages:', error);
    res.status(500).json({ error: 'Failed to fetch messages' });
  }
});

// Send a message to a chat group
app.post('/api/chat/groups/:groupId/messages', isAuthenticated, async (req, res) => {
  try {
    const { groupId } = req.params;
    const { content } = req.body;
    
    // Verify user is a member of this group
    const group = await ChatGroup.findOne({
      _id: groupId,
      members: req.session.user.id
    });
    
    if (!group) {
      return res.status(403).json({ error: 'Not authorized to send messages to this chat group' });
    }
    
    // Create and save new message
    const newMessage = new Message({
      chatGroup: groupId,
      sender: req.session.user.id,
      content
    });
    
    await newMessage.save();
    await newMessage.populate('sender', 'username');
    
    res.json(newMessage);
  } catch (error) {
    console.error('Error sending message:', error);
    res.status(500).json({ error: 'Failed to send message' });
  }
});




const DirectMessage = require('./models/DirectMessage');

// ----- DIRECT MESSAGING API ROUTES -----

// Get conversations (unique people user has messaged with)
app.get('/api/messages/conversations', isAuthenticated, async (req, res) => {
  try {
    // Find all conversations where user is either the sender or recipient
    const sentMessages = await DirectMessage.find({ sender: req.session.user.id })
      .distinct('recipient');
    
    const receivedMessages = await DirectMessage.find({ recipient: req.session.user.id })
      .distinct('sender');
    
    // Combine and remove duplicates
    const allUserIds = [...new Set([...sentMessages, ...receivedMessages])];
    
    // Fetch user details for each user ID
    const conversations = await User.find({
      _id: { $in: allUserIds }
    }).select('username');
    
    res.json(conversations);
  } catch (error) {
    console.error('Error fetching conversations:', error);
    res.status(500).json({ error: 'Failed to fetch conversations' });
  }
});

// Get messages between current user and another user
app.get('/api/messages/:userId', isAuthenticated, async (req, res) => {
  try {
    const { userId } = req.params;
    
    // Verify this user is a friend
    const friendship = await Friend.findOne({
      $or: [
        { user: req.session.user.id, friend: userId, status: 'accepted' },
        { user: userId, friend: req.session.user.id, status: 'accepted' }
      ]
    });
    
    if (!friendship) {
      return res.status(403).json({ error: 'You can only message your friends' });
    }
    
    // Get messages between users
    const messages = await DirectMessage.find({
      $or: [
        { sender: req.session.user.id, recipient: userId },
        { sender: userId, recipient: req.session.user.id }
      ]
    })
    .populate('sender', 'username')
    .sort({ sentAt: 1 });
    
    // Mark messages as read
    await DirectMessage.updateMany(
      { sender: userId, recipient: req.session.user.id, read: false },
      { read: true }
    );
    
    res.json(messages);
  } catch (error) {
    console.error('Error fetching messages:', error);
    res.status(500).json({ error: 'Failed to fetch messages' });
  }
});


// Send a direct message
app.post('/api/messages/:userId', isAuthenticated, async (req, res) => {
  try {
    const { userId } = req.params;
    const { content } = req.body;
    
    // Verify recipient exists and is a friend
    const recipient = await User.findById(userId);
    if (!recipient) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    const friendship = await Friend.findOne({
      $or: [
        { user: req.session.user.id, friend: userId, status: 'accepted' },
        { user: userId, friend: req.session.user.id, status: 'accepted' }
      ]
    });
    
    if (!friendship) {
      return res.status(403).json({ error: 'You can only message your friends' });
    }
    
    // Create and save message
    const newMessage = new DirectMessage({
      sender: req.session.user.id,
      recipient: userId,
      content
    });
    
    await newMessage.save();
    await newMessage.populate('sender', 'username');
    
    res.json(newMessage);
  } catch (error) {
    console.error('Error sending message:', error);
    res.status(500).json({ error: 'Failed to send message' });
  }
});










// Spotify API Routes
// Search Spotify tracks
app.get('/api/spotify/search', isAuthenticated, async (req, res) => {
  const { query } = req.query;
  
  if (!query) {
    return res.json([]);
  }
  
  if (!req.session.spotifyAccessToken) {
    return res.status(401).json({ error: 'Spotify not connected' });
  }
  
  try {
    spotifyApi.setAccessToken(req.session.spotifyAccessToken);
    
    const data = await spotifyApi.searchTracks(query, { limit: 10 });
    const tracks = data.body.tracks.items.map(track => ({
      id: track.id,
      title: track.name,
      artist: track.artists.map(artist => artist.name).join(', '),
      albumCover: track.album.images[1]?.url || track.album.images[0]?.url,
      previewUrl: track.preview_url,
      spotifyUri: track.uri,
      externalUrl: track.external_urls.spotify
    }));
    
    res.json(tracks);
  } catch (error) {
    console.error('Error searching Spotify:', error);
    res.status(500).json({ error: 'Failed to search Spotify' });
  }
});

// Save track to user's music library
app.post('/api/music/spotify', isAuthenticated, async (req, res) => {
  const { spotifyId, title, artist, albumCover, previewUrl, spotifyUri, externalUrl } = req.body;
  
  if (!spotifyId || !title) {
    return res.status(400).json({ error: 'Missing required fields' });
  }
  
  try {
    // Check if track already exists
    const existingTrack = await Music.findOne({ 
      userId: req.session.user.id,
      spotifyId
    });
    
    if (existingTrack) {
      return res.json(existingTrack);
    }
    
    // Create new music entry
    const newMusic = new Music({
      userId: req.session.user.id,
      title,
      artist,
      spotifyId,
      albumCover,
      previewUrl,
      spotifyUri,
      externalUrl
    });
    
    await newMusic.save();
    
    res.json(newMusic);
  } catch (error) {
    console.error('Error saving music:', error);
    res.status(500).json({ error: 'Failed to save music' });
  }
});

// Get user's Spotify music
app.get('/api/music', isAuthenticated, async (req, res) => {
  try {
    const music = await Music.find({ userId: req.session.user.id });
    res.json(music);
  } catch (error) {
    console.error('Error fetching music:', error);
    res.status(500).json({ error: 'Failed to fetch music' });
  }
});

// Share music with a friend
app.post('/api/music/share', isAuthenticated, async (req, res) => {
  try {
    const { musicId, friendId } = req.body;
    
    // Validate music exists and belongs to user
    const music = await Music.findOne({ 
      _id: musicId,
      userId: req.session.user.id
    });
    
    if (!music) {
      return res.status(404).json({ error: 'Music not found or not owned by you' });
    }
    
    // Validate friend exists and is actually a friend
    const friendship = await Friend.findOne({
      $or: [
        { user: req.session.user.id, friend: friendId, status: 'accepted' },
        { user: friendId, friend: req.session.user.id, status: 'accepted' }
      ]
    });
    
    if (!friendship) {
      return res.status(400).json({ error: 'User is not in your friends list' });
    }
    
    // Check if already shared
    const existingShare = await SharedMusic.findOne({
      musicId,
      sharedWith: friendId,
      sharedBy: req.session.user.id
    });
    
    if (existingShare) {
      return res.status(400).json({ error: 'Music already shared with this friend' });
    }
    
    // Create new share
    const newShare = new SharedMusic({
      musicId,
      sharedBy: req.session.user.id,
      sharedWith: friendId
    });
    
    await newShare.save();
    
    res.json(newShare);
  } catch (error) {
    console.error('Error sharing music:', error);
    res.status(500).json({ error: 'Failed to share music' });
  }
});

// Get music shared with me
app.get('/api/music/shared', isAuthenticated, async (req, res) => {
  try {
    const sharedWithMe = await SharedMusic.find({ 
      sharedWith: req.session.user.id 
    })
    .populate({
      path: 'musicId',
      model: 'Music'
    })
    .populate({
      path: 'sharedBy',
      model: 'User',
      select: 'username email'
    });
    
    res.json(sharedWithMe);
  } catch (error) {
    console.error('Error fetching shared music:', error);
    res.status(500).json({ error: 'Failed to fetch shared music' });
  }
});



// Error handler for uncaught exceptions
process.on('uncaughtException', (err) => {
  console.error('UNCAUGHT EXCEPTION:', err);
});

// Start the server with better error handling
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
}).on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use. Try a different port.`);
  } else {
    console.error('Error starting server:', err);
  }
});