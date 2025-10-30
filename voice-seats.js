// إدارة المقاعد الصوتية
class VoiceSeatsManager {
    constructor() {
        this.seats = [];
        this.currentUserSeat = null;
        this.audioContext = null;
        this.analyser = null;
        this.microphone = null;
        this.isTalking = false;
        this.voiceLevels = {};
        this.init();
    }

    init() {
        this.createSeats();
        this.setupEventListeners();
        this.setupAudioAnalysis();
        this.setupPageUnloadListener();
    }

    createSeats() {
        const container = document.getElementById('voiceSeatsContainer');
        if (!container) return;

        for (let i = 1; i <= 5; i++) {
            const seat = document.createElement('div');
            seat.className = 'voice-seat';
            seat.id = `voiceSeat${i}`;
            seat.innerHTML = `
                <div class="voice-seat-empty">
                    <i class="fas fa-microphone-slash"></i>
                    <span>مقعد ${i}</span>
                </div>
                <div class="voice-seat-status"></div>
                <div class="voice-level-indicator">
                    <div class="voice-level-bar" id="voiceLevel${i}"></div>
                </div>
                <div class="voice-seat-controls">
                    <button class="voice-control-btn mute" onclick="voiceManager.toggleMute('seat${i}')">
                        <i class="fas fa-volume-mute"></i>
                    </button>
                    <button class="voice-control-btn kick" onclick="voiceManager.kickUser('seat${i}')">
                        <i class="fas fa-user-slash"></i>
                    </button>
                </div>
            `;
            container.appendChild(seat);
            
            this.seats.push({
                id: `seat${i}`,
                element: seat,
                occupied: false,
                userId: null,
                username: null,
                avatar: null,
                muted: false,
                talking: false
            });
        }
    }

    setupEventListeners() {
        // حدث الانضمام للمقعد
        const joinBtn = document.getElementById('joinVoiceBtn');
        if (joinBtn) {
            joinBtn.addEventListener('click', () => {
                this.toggleJoinVoice();
            });
        }

        // تحديث حالة الصوت بانتظام
        setInterval(() => {
            this.updateVoiceLevels();
        }, 100);

        // الاستماع لتغيرات حالة المستخدمين
        this.listenToUserChanges();
    }

    setupPageUnloadListener() {
        // الخروج التلقائي عند مغادرة الصفحة
        window.addEventListener('beforeunload', () => {
            this.autoLeaveSeat();
        });

        // الخروج التلقائي عند إغلاق المتصفح
        window.addEventListener('unload', () => {
            this.autoLeaveSeat();
        });

        // الخروج التلقائي عند تغيير الصفحة
        window.addEventListener('pagehide', () => {
            this.autoLeaveSeat();
        });

        // الخروج التلقائي عند فقدان الاتصال
        window.addEventListener('offline', () => {
            this.autoLeaveSeat();
        });

        // الخروج التلقائي عند تسجيل الخروج من التطبيق
        if (typeof logout === 'function') {
            const originalLogout = logout;
            logout = () => {
                this.autoLeaveSeat();
                originalLogout();
            };
        }
    }

    async autoLeaveSeat() {
        if (this.currentUserSeat) {
            console.log('الخروج التلقائي من المقعد الصوتي...');
            
            // إيقاف الميكروفون
            if (this.microphone) {
                this.microphone.disconnect();
                this.microphone = null;
            }

            // تحديث قاعدة البيانات
            const seat = this.seats.find(s => s.id === this.currentUserSeat);
            if (seat) {
                await this.removeSeatFromDatabase(seat.id);
            }

            // إغلاق سياق الصوت
            if (this.audioContext) {
                await this.audioContext.close();
            }
        }
    }

    setupAudioAnalysis() {
        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            this.analyser = this.audioContext.createAnalyser();
            this.analyser.fftSize = 256;
        } catch (error) {
            console.log('لا يمكن تهيئة تحليل الصوت:', error);
        }
    }

    async toggleJoinVoice() {
        const joinBtn = document.getElementById('joinVoiceBtn');
        
        if (this.currentUserSeat) {
            // مغادرة المقعد
            await this.leaveSeat();
            joinBtn.classList.remove('joined');
            joinBtn.innerHTML = '<i class="fas fa-microphone"></i> انضم للصوت';
        } else {
            // الانضمام لمقعد
            const availableSeat = this.seats.find(seat => !seat.occupied);
            if (availableSeat) {
                await this.joinSeat(availableSeat.id);
                joinBtn.classList.add('joined');
                joinBtn.innerHTML = '<i class="fas fa-microphone-slash"></i> مغادرة الصوت';
            } else {
                this.showNotification('لا توجد مقاعد صوتية متاحة', 'error');
            }
        }
    }

    async joinSeat(seatId) {
        try {
            const seat = this.seats.find(s => s.id === seatId);
            if (!seat) return;

            // طلب إذن الميكروفون
            const stream = await navigator.mediaDevices.getUserMedia({ 
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true
                } 
            });

            if (this.audioContext && this.analyser) {
                this.microphone = this.audioContext.createMediaStreamSource(stream);
                this.microphone.connect(this.analyser);
            }

            // تحديث واجهة المقعد
            const currentUser = firebase.auth().currentUser;
            if (currentUser) {
                seat.occupied = true;
                seat.userId = currentUser.uid;
                seat.username = currentUser.displayName || 'مستخدم';
                seat.avatar = currentUser.photoURL;
                seat.muted = false;
                seat.talking = false;

                this.updateSeatUI(seat);
                this.currentUserSeat = seatId;

                // حفظ في قاعدة البيانات
                await this.saveSeatToDatabase(seat);

                this.showNotification('تم الانضمام للمقعد الصوتي', 'success');
            }

        } catch (error) {
            console.error('خطأ في الانضمام للمقعد:', error);
            this.showNotification('خطأ في الوصول للميكروفون', 'error');
        }
    }

    async leaveSeat() {
        if (!this.currentUserSeat) return;

        const seat = this.seats.find(s => s.id === this.currentUserSeat);
        if (seat) {
            // إيقاف الميكروفون
            if (this.microphone) {
                this.microphone.disconnect();
                this.microphone = null;
            }

            // تحديث واجهة المقعد
            seat.occupied = false;
            seat.userId = null;
            seat.username = null;
            seat.avatar = null;
            seat.muted = false;
            seat.talking = false;

            this.updateSeatUI(seat);
            this.currentUserSeat = null;

            // حذف من قاعدة البيانات
            await this.removeSeatFromDatabase(seat.id);

            this.showNotification('تم مغادرة المقعد الصوتي', 'info');
        }
    }

    updateSeatUI(seat) {
        const seatElement = seat.element;
        
        if (seat.occupied) {
            seatElement.innerHTML = `
                <img src="${seat.avatar || 'https://via.placeholder.com/40'}" 
                     class="voice-seat-avatar" 
                     onerror="this.src='https://via.placeholder.com/40'">
                <div class="voice-seat-username">${seat.username}</div>
                <div class="voice-seat-status"></div>
                <div class="voice-level-indicator">
                    <div class="voice-level-bar" id="voiceLevel${seat.id.replace('seat', '')}"></div>
                </div>
                <div class="voice-seat-controls">
                    <button class="voice-control-btn mute" onclick="voiceManager.toggleMute('${seat.id}')">
                        <i class="fas fa-volume-mute"></i>
                    </button>
                    <button class="voice-control-btn kick" onclick="voiceManager.kickUser('${seat.id}')">
                        <i class="fas fa-user-slash"></i>
                    </button>
                </div>
            `;
        } else {
            seatElement.innerHTML = `
                <div class="voice-seat-empty">
                    <i class="fas fa-microphone-slash"></i>
                    <span>مقعد ${seat.id.replace('seat', '')}</span>
                </div>
                <div class="voice-seat-status"></div>
                <div class="voice-level-indicator">
                    <div class="voice-level-bar" id="voiceLevel${seat.id.replace('seat', '')}"></div>
                </div>
                <div class="voice-seat-controls">
                    <button class="voice-control-btn mute" onclick="voiceManager.toggleMute('${seat.id}')">
                        <i class="fas fa-volume-mute"></i>
                    </button>
                    <button class="voice-control-btn kick" onclick="voiceManager.kickUser('${seat.id}')">
                        <i class="fas fa-user-slash"></i>
                    </button>
                </div>
            `;
        }

        // تحديث حالة المقعد
        seatElement.classList.toggle('occupied', seat.occupied);
        seatElement.classList.toggle('muted', seat.muted);
        seatElement.classList.toggle('talking', seat.talking);
    }

    async toggleMute(seatId) {
        const seat = this.seats.find(s => s.id === seatId);
        if (seat && seat.occupied) {
            seat.muted = !seat.muted;
            this.updateSeatUI(seat);
            
            // تحديث في قاعدة البيانات
            await firebase.database().ref(`voiceSeats/${seatId}/muted`).set(seat.muted);
            
            this.showNotification(`تم ${seat.muted ? 'كتم' : 'إلغاء كتم'} الصوت`, 'info');
        }
    }

    async kickUser(seatId) {
        const seat = this.seats.find(s => s.id === seatId);
        if (seat && seat.occupied) {
            if (confirm(`هل تريد طرد ${seat.username} من المقعد الصوتي؟`)) {
                // إرسال طلب طرد للمستخدم
                await firebase.database().ref(`users/${seat.userId}/voiceKick`).set({
                    kickedBy: firebase.auth().currentUser.uid,
                    kickedAt: Date.now(),
                    seatId: seatId
                });
                this.showNotification(`تم طرد ${seat.username} من المقعد الصوتي`, 'warning');
            }
        }
    }

    updateVoiceLevels() {
        if (!this.analyser || !this.currentUserSeat) return;

        const dataArray = new Uint8Array(this.analyser.frequencyBinCount);
        this.analyser.getByteFrequencyData(dataArray);

        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) {
            sum += dataArray[i];
        }
        const average = sum / dataArray.length;
        const voiceLevel = Math.min(average / 128, 1); // تطبيع المستوى

        // تحديث مؤشر الصوت للمستخدم الحالي
        const voiceBar = document.getElementById(`voiceLevel${this.currentUserSeat.replace('seat', '')}`);
        if (voiceBar) {
            voiceBar.style.width = `${voiceLevel * 100}%`;
        }

        // تحديث حالة التحدث
        const seat = this.seats.find(s => s.id === this.currentUserSeat);
        if (seat) {
            const wasTalking = seat.talking;
            seat.talking = voiceLevel > 0.1; // عتبة التحدث

            if (wasTalking !== seat.talking) {
                this.updateSeatUI(seat);
                this.updateTalkingStateInDatabase(seat);
            }
        }
    }

    async updateTalkingStateInDatabase(seat) {
        if (seat.userId) {
            await firebase.database().ref(`voiceSeats/${seat.id}/talking`).set(seat.talking);
        }
    }

    listenToUserChanges() {
        // الاستماع لتغيرات المقاعد الصوتية
        firebase.database().ref('voiceSeats').on('value', (snapshot) => {
            const seatsData = snapshot.val() || {};
            
            this.seats.forEach(seat => {
                const seatData = seatsData[seat.id];
                if (seatData) {
                    // تحديث بيانات المقعد من قاعدة البيانات
                    seat.occupied = !!seatData.userId;
                    seat.userId = seatData.userId;
                    seat.username = seatData.username;
                    seat.avatar = seatData.avatar;
                    seat.muted = seatData.muted || false;
                    seat.talking = seatData.talking || false;
                    
                    this.updateSeatUI(seat);
                } else {
                    // إعادة تعيين المقعد إذا لم توجد بيانات
                    if (seat.occupied) {
                        seat.occupied = false;
                        seat.userId = null;
                        seat.username = null;
                        seat.avatar = null;
                        seat.muted = false;
                        seat.talking = false;
                        this.updateSeatUI(seat);
                    }
                }
            });
        });

        // الاستماع لطلبات الطرد
        const currentUser = firebase.auth().currentUser;
        if (currentUser) {
            firebase.database().ref(`users/${currentUser.uid}/voiceKick`).on('value', (snapshot) => {
                if (snapshot.exists()) {
                    const kickData = snapshot.val();
                    if (kickData && kickData.seatId) {
                        this.leaveSeat();
                        this.showNotification('تم طردك من المقعد الصوتي', 'warning');
                        // حذف طلب الطرد
                        firebase.database().ref(`users/${currentUser.uid}/voiceKick`).remove();
                    }
                }
            });
        }

        // الاستماع لحالة اتصال المستخدم
        firebase.database().ref('.info/connected').on('value', (snapshot) => {
            if (snapshot.val() === false) {
                this.autoLeaveSeat();
            }
        });
    }

    async saveSeatToDatabase(seat) {
        await firebase.database().ref(`voiceSeats/${seat.id}`).set({
            userId: seat.userId,
            username: seat.username,
            avatar: seat.avatar,
            muted: seat.muted,
            talking: seat.talking,
            joinedAt: Date.now(),
            lastActivity: Date.now()
        });
    }

    async removeSeatFromDatabase(seatId) {
        await firebase.database().ref(`voiceSeats/${seatId}`).remove();
    }

    showNotification(message, type = 'info') {
        // استخدام نظام الإشعارات الموجود
        if (window.showNotification) {
            window.showNotification(message, type);
        } else {
            // نظام إشعارات بديل
            const notification = document.createElement('div');
            notification.className = `voice-notification ${type}`;
            notification.innerHTML = `
                <i class="fas fa-${type === 'success' ? 'check' : type === 'error' ? 'exclamation-triangle' : type === 'warning' ? 'exclamation-circle' : 'info-circle'}"></i>
                <span>${message}</span>
            `;
            document.body.appendChild(notification);
            
            setTimeout(() => {
                notification.remove();
            }, 3000);
        }
    }

    // تنظيف الموارد
    cleanup() {
        if (this.currentUserSeat) {
            this.leaveSeat();
        }
        if (this.audioContext) {
            this.audioContext.close();
        }
        
        // إزالة المستمعين للأحداث
        window.removeEventListener('beforeunload', this.autoLeaveSeat);
        window.removeEventListener('unload', this.autoLeaveSeat);
        window.removeEventListener('pagehide', this.autoLeaveSeat);
        window.removeEventListener('offline', this.autoLeaveSeat);
    }
}

// تهيئة مدير المقاعد الصوتية
let voiceManager;

document.addEventListener('DOMContentLoaded', function() {
    voiceManager = new VoiceSeatsManager();
});

// تنظيف عند إغلاق الصفحة
window.addEventListener('beforeunload', function() {
    if (voiceManager) {
        voiceManager.cleanup();
    }
});

// تصدير للاستخدام في ملفات أخرى
if (typeof module !== 'undefined' && module.exports) {
    module.exports = VoiceSeatsManager;
}