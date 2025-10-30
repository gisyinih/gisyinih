// التطبيق الرئيسي - تهيئة وتنسيق جميع المكونات

// العناصر الأساسية في الصفحة
const messagesContainer = document.getElementById('messagesContainer');
const messageInput = document.getElementById('messageInput');
const userList = document.getElementById('userList');
const onlineCount = document.getElementById('onlineCount');
const onlineCountBadge = document.getElementById('onlineCountBadge');
const roomTitle = document.getElementById('roomTitle');
const roomStatus = document.getElementById('roomStatus');
const roomPermissions = document.getElementById('roomPermissions');
const chatPermission = document.getElementById('chatPermission');
const invitePermission = document.getElementById('invitePermission');
const usersSidebar = document.getElementById('usersSidebar');
const toggleUsersBtn = document.getElementById('toggleUsersBtn');
const scrollToBottomBtn = document.getElementById('scrollToBottomBtn');
const adminPanelBtn = document.getElementById('adminPanelBtn');
const adminPanel = document.getElementById('adminPanel');
const transferOwnerBtn = document.getElementById('transferOwnerBtn');
const userOptionsModal = document.getElementById('userOptionsModal');
const selectedUserName = document.getElementById('selectedUserName');
const selectedUserAvatar = document.getElementById('selectedUserAvatar');
const selectedUserRole = document.getElementById('selectedUserRole');
const selectedUserStatus = document.getElementById('selectedUserStatus');
const selectedUserBio = document.getElementById('selectedUserBio');
const selectedUserPoints = document.getElementById('selectedUserPoints');
const kickOption = document.getElementById('kickOption');
const adminOption = document.getElementById('adminOption');
const moderatorOption = document.getElementById('moderatorOption');
const vipOption = document.getElementById('vipOption');
const transferOwnerOption = document.getElementById('transferOwnerOption');
const adminToggleText = document.getElementById('adminToggleText');
const moderatorToggleText = document.getElementById('moderatorToggleText');
const vipToggleText = document.getElementById('vipToggleText');
const controlMessageModal = document.getElementById('controlMessageModal');
const controlMessageText = document.getElementById('controlMessageText');
const controlMessageTarget = document.getElementById('controlMessageTarget');
const controlMessageSpecificUser = document.getElementById('controlMessageSpecificUser');
const permissionDenied = document.getElementById('permissionDenied');
const permissionMessage = document.getElementById('permissionMessage');
const editMessageModal = document.getElementById('editMessageModal');
const editMessageText = document.getElementById('editMessageText');
const typingIndicator = document.getElementById('typingIndicator');
const notification = document.getElementById('notification');
const notificationMessage = document.getElementById('notificationMessage');
const importantMessageBtn = document.getElementById('importantMessageBtn');
const loadingMessages = document.getElementById('loadingMessages');
const userSearchInput = document.getElementById('userSearchInput');
const storeModal = document.getElementById('storeModal');
const storeItems = document.getElementById('storeItems');
const friendsModal = document.getElementById('friendsModal');
const friendsRequestsList = document.getElementById('friendsRequestsList');
const friendRequestsBadge = document.getElementById('friendRequestsBadge');
const messagesModal = document.getElementById('messagesModal');
const privateMessagesList = document.getElementById('privateMessagesList');
const unreadMessagesBadge = document.getElementById('unreadMessagesBadge');
const userPointsBadge = document.getElementById('userPointsBadge');

// الحصول على معرف الغرفة من الرابط
const urlParams = new URLSearchParams(window.location.search);
const roomId = urlParams.get('roomId');

// متغيرات الحالة
let currentUser = null;
let currentUsername = localStorage.getItem('username') || "مستخدم";
let currentUserAvatar = localStorage.getItem('avatar') || "https://via.placeholder.com/50";
let currentUserStatus = localStorage.getItem('status') || "online";
let currentUserPoints = parseInt(localStorage.getItem('points')) || 150; // نقاط ترحيبية 150
let selectedUserId = null;
let selectedUserData = null;
let isAdmin = false;
let isModerator = false;
let isVIP = false;
let isRoomOwner = false;
let roomAdmins = {};
let roomModerators = {};
let roomVIPs = {};
let roomData = {};
let bannedUsers = {};
let onlineUsers = {};
let isScrolledUp = false;
let userPermissions = {};
let typingTimeout = null;
let isTyping = false;
let messagesLimit = 50;
let oldestMessageTimestamp = null;
let editingMessageId = null;
let userPresenceRef = null;
let messagesRef = null;
let typingRef = null;
let friendRequestsRef = null;
let privateMessagesRef = null;
let userItemsRef = null;
let unreadMessagesCount = 0;
let friendRequestsCount = 0;

// استجابة لتغير حالة المصادقة
firebase.auth().onAuthStateChanged(async user => {
  if (user) {
    currentUser = user;
    
    // إذا كان المستخدم مسجلاً بجوجل، استخدم بياناته
    const isGoogleUser = user.providerData.some(provider => provider.providerId === 'google.com');
    
    if (isGoogleUser) {
      currentUsername = user.displayName || "مستخدم";
      currentUserAvatar = user.photoURL || "https://via.placeholder.com/50";
      
      // حفظ بيانات المستخدم
      localStorage.setItem('username', currentUsername);
      localStorage.setItem('avatar', currentUserAvatar);
      
      // حفظ في قاعدة البيانات
      await firebase.database().ref(`users/${user.uid}`).set({
        username: currentUsername,
        avatar: currentUserAvatar,
        email: user.email,
        status: currentUserStatus,
        points: currentUserPoints,
        lastLogin: firebase.database.ServerValue.TIMESTAMP
      });
    } else if (!localStorage.getItem('username')) {
      // إذا لم يكن هناك اسم مخزن ولم يكن مسجلاً بجوجل، اطلب من المستخدم إدخال اسم
      const username = prompt("الرجاء إدخال اسم المستخدم:");
      if (username) {
        currentUsername = username;
        localStorage.setItem('username', username);
        localStorage.setItem('avatar', currentUserAvatar);
        
        await firebase.database().ref(`users/${user.uid}`).set({
          username: currentUsername,
          avatar: currentUserAvatar,
          status: currentUserStatus,
          points: currentUserPoints,
          lastLogin: firebase.database.ServerValue.TIMESTAMP
        });
      } else {
        currentUsername = "مستخدم";
        localStorage.setItem('username', currentUsername);
        localStorage.setItem('avatar', currentUserAvatar);
        
        await firebase.database().ref(`users/${user.uid}`).set({
          username: currentUsername,
          avatar: currentUserAvatar,
          status: currentUserStatus,
          points: currentUserPoints,
          lastLogin: firebase.database.ServerValue.TIMESTAMP
        });
      }
    }
    
    // تحديث نقاط المستخدم في الواجهة
    userPointsBadge.textContent = currentUserPoints;
    
    // تحميل بيانات الغرفة والتحقق من الصلاحيات
    await loadRoomData();
    
    // تحميل صلاحيات المستخدم
    const permissionsSnapshot = await firebase.database().ref(`roomPermissions/${roomId}/${user.uid}`).once('value');
    userPermissions = permissionsSnapshot.val() || {
      allowed: true,
      canChat: true,
      canInvite: false,
      canManageMessages: false,
      canManageUsers: false,
      canManageRoom: false
    };
    
    // تحديث عرض الصلاحيات
    updatePermissionsDisplay();
    
    // إذا كان المستخدم غير مصرح له، لا نكمل تحميل الصفحة
    if (!userPermissions.allowed) {
      permissionDenied.style.display = "flex";
      permissionMessage.textContent = userPermissions.message || "ليس لديك الصلاحية للدخول إلى هذه الغرفة";
      return;
    }
    
    // تحديث حالة المستخدم في الغرفة
    updateUserPresence();
    
    // الاستماع لتحديثات المديرين
    firebase.database().ref(`rooms/${roomId}/admins`).on("value", snapshot => {
      roomAdmins = snapshot.val() || {};
      isAdmin = roomAdmins.hasOwnProperty(user.uid);
      isRoomOwner = roomData.owner === user.uid;
      updateUIForAdminStatus();
    });
    
    // الاستماع لتحديثات المساعدين
    firebase.database().ref(`rooms/${roomId}/moderators`).on("value", snapshot => {
      roomModerators = snapshot.val() || {};
      isModerator = roomModerators.hasOwnProperty(user.uid);
      updateUIForAdminStatus();
    });
    
    // الاستماع لتحديثات الأعضاء المميزين
    firebase.database().ref(`rooms/${roomId}/vips`).on("value", snapshot => {
      roomVIPs = snapshot.val() || {};
      isVIP = roomVIPs.hasOwnProperty(user.uid);
      updateUIForAdminStatus();
    });
    
    // الاستماع للأعضاء المتواجدين
    firebase.database().ref(`roomUsers/${roomId}`).on("value", snapshot => {
      onlineUsers = snapshot.val() || {};
      updateOnlineUsersList();
      const onlineCountValue = Object.keys(onlineUsers).length;
      onlineCount.textContent = onlineCountValue;
      onlineCountBadge.textContent = onlineCountValue;
      
      // تحديث قائمة المستخدمين لرسائل التحكم
      updateControlMessageUsers();
    });
    
    // الاستماع للرسائل
    listenForMessages();
    
    // الاستماع لمؤشرات الكتابة
    listenForTyping();
    
    // الاستماع لطلبات الصداقة
    listenForFriendRequests();
    
    // الاستماع للرسائل الخاصة
    listenForPrivateMessages();
    
    // تحميل العناصر المشتراة من المتجر
    loadUserItems();
    
    // الاستماع لتحديثات نقاط المستخدم
    listenForUserPoints();
    
    // التحقق من التمرير
    messagesContainer.addEventListener('scroll', checkScrollPosition);
    
    // تحميل المزيد من الرسائل عند التمرير لأعلى
    messagesContainer.addEventListener('scroll', loadMoreMessages);
  } else {
    // إذا لم يكن المستخدم مسجلاً دخولاً، عرض خيارات تسجيل الدخول
    const loginMethod = confirm("هل تريد تسجيل الدخول باستخدام جوجل؟ (موافق لجوجل، إلغاء للدخول كضيف)");
    
    if (loginMethod) {
      // تسجيل الدخول بجوجل
      firebase.auth().signInWithPopup(new firebase.auth.GoogleAuthProvider())
        .then((result) => {
          // تم تسجيل الدخول بنجاح
          const user = result.user;
          currentUsername = user.displayName;
          currentUserAvatar = user.photoURL;
          
          // حفظ بيانات المستخدم
          localStorage.setItem('username', currentUsername);
          localStorage.setItem('avatar', currentUserAvatar);
          localStorage.setItem('points', currentUserPoints);
          
          // حفظ في قاعدة البيانات
          return firebase.database().ref(`users/${user.uid}`).set({
            username: currentUsername,
            avatar: currentUserAvatar,
            email: user.email,
            status: currentUserStatus,
            points: currentUserPoints,
            lastLogin: firebase.database.ServerValue.TIMESTAMP
          });
        })
        .catch((error) => {
          console.error("خطأ في تسجيل الدخول بجوجل:", error);
          showNotification("خطأ في تسجيل الدخول بجوجل", "error");
          // إذا فشل تسجيل الدخول بجوجل، انتقل إلى تسجيل الدخول كضيف
          firebase.auth().signInAnonymously();
        });
    } else {
      // تسجيل الدخول كضيف
      firebase.auth().signInAnonymously()
        .then(() => {
          console.log("تم تسجيل الدخول كضيف");
        })
        .catch(error => {
          console.error("خطأ في تسجيل الدخول التلقائي:", error);
          showNotification("خطأ في تسجيل الدخول", "error");
          window.location.href = "login.html";
        });
    }
  }
});

// الاستماع لتحديثات نقاط المستخدم
function listenForUserPoints() {
  firebase.database().ref(`users/${currentUser.uid}/points`).on("value", snapshot => {
    const points = snapshot.val() || 0;
    currentUserPoints = points;
    localStorage.setItem('points', points);
    userPointsBadge.textContent = points;
  });
}

// تحميل بيانات الغرفة
async function loadRoomData() {
  try {
    const snapshot = await firebase.database().ref(`rooms/${roomId}`).once('value');
    roomData = snapshot.val();
    
    if (!roomData) {
      // إذا لم تكن الغرفة موجودة، قم بإنشائها
      roomData = {
        name: "غرفة جديدة",
        isPrivate: false,
        owner: currentUser.uid,
        createdAt: firebase.database.ServerValue.TIMESTAMP
      };
      
      await firebase.database().ref(`rooms/${roomId}`).set(roomData);
      
      // جعل المستخدم مديراً ومشرفاً وVIP
      const updates = {};
      updates[`rooms/${roomId}/admins/${currentUser.uid}`] = {
        role: "admin",
        assignedBy: currentUser.uid,
        timestamp: firebase.database.ServerValue.TIMESTAMP
      };
      
      updates[`rooms/${roomId}/moderators/${currentUser.uid}`] = {
        role: "moderator",
        assignedBy: currentUser.uid,
        timestamp: firebase.database.ServerValue.TIMESTAMP
      };
      
      updates[`rooms/${roomId}/vips/${currentUser.uid}`] = {
        assignedBy: currentUser.uid,
        timestamp: firebase.database.ServerValue.TIMESTAMP
      };
      
      await firebase.database().ref().update(updates);
    }
    
    roomTitle.textContent = roomData.name || "غرفة الدردشة";
    roomStatus.textContent = roomData.isPrivate ? "خاصة" : "عامة";
    roomStatus.style.backgroundColor = roomData.isPrivate ? "var(--owner-color)" : "var(--primary-color)";
    isRoomOwner = roomData.owner === currentUser?.uid;
    
    // تحميل أدوار المستخدمين
    const adminsSnapshot = await firebase.database().ref(`rooms/${roomId}/admins`).once('value');
    roomAdmins = adminsSnapshot.val() || {};
    isAdmin = roomAdmins.hasOwnProperty(currentUser?.uid);
    
    const moderatorsSnapshot = await firebase.database().ref(`rooms/${roomId}/moderators`).once('value');
    roomModerators = moderatorsSnapshot.val() || {};
    isModerator = roomModerators.hasOwnProperty(currentUser?.uid);
    
    const vipsSnapshot = await firebase.database().ref(`rooms/${roomId}/vips`).once('value');
    roomVIPs = vipsSnapshot.val() || {};
    isVIP = roomVIPs.hasOwnProperty(currentUser?.uid);
    
    updateUIForAdminStatus();
  } catch (error) {
    console.error("خطأ في تحميل بيانات الغرفة:", error);
    showNotification("خطأ في تحميل بيانات الغرفة", "error");
  }
}

// تحديث عرض الصلاحيات
function updatePermissionsDisplay() {
  chatPermission.style.display = userPermissions.canChat ? 'inline-block' : 'none';
  invitePermission.style.display = userPermissions.canInvite ? 'inline-block' : 'none';
}

// تحديث حالة المستخدم في الغرفة
function updateUserPresence() {
  try {
    userPresenceRef = firebase.database().ref(`roomUsers/${roomId}/${currentUser.uid}`);
    
    // تحديث حالة المستخدم في الغرفة
    userPresenceRef.set({
      username: currentUsername,
      avatar: currentUserAvatar,
      status: currentUserStatus,
      points: currentUserPoints,
      isAdmin: isAdmin,
      isModerator: isModerator,
      isVIP: isVIP,
      isOwner: isRoomOwner,
      lastActive: firebase.database.ServerValue.TIMESTAMP
    });
    
    // تحديث النشاط عند الخروج
    window.addEventListener('beforeunload', () => {
      if (userPresenceRef) {
        userPresenceRef.remove();
      }
    });
    
    // تحديث حالة الكتابة
    typingRef = firebase.database().ref(`typing/${roomId}/${currentUser.uid}`);
  } catch (error) {
    console.error("خطأ في تحديث حالة المستخدم:", error);
  }
}

// تحديث واجهة المستخدم بناءً على صلاحيات المدير
function updateUIForAdminStatus() {
  try {
    adminPanelBtn.style.display = (isAdmin || isModerator) ? "block" : "none";
    transferOwnerBtn.style.display = isRoomOwner ? "block" : "none";
    importantMessageBtn.style.display = (isAdmin || isModerator) ? "block" : "none";
    
    // تحديث خيارات الإدارة في نافذة خيارات المستخدم
    kickOption.style.display = (isAdmin || isModerator) ? 'flex' : 'none';
    adminOption.style.display = isRoomOwner ? 'flex' : 'none';
    moderatorOption.style.display = isAdmin ? 'flex' : 'none';
    vipOption.style.display = isAdmin ? 'flex' : 'none';
    transferOwnerOption.style.display = isRoomOwner ? 'flex' : 'none';
  } catch (error) {
    console.error("خطأ في تحديث واجهة المدير:", error);
  }
}