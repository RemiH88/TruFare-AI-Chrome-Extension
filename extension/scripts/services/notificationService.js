/**
 * TruFare Notification Service
 * Handles Chrome notifications for price alerts and insights
 */

class NotificationService {
  constructor() {
    this.notificationQueue = [];
    this.userPreferences = {
      enableNotifications: true,
      quietHours: { start: 22, end: 8 }, // 10PM to 8AM
      maxDailyNotifications: 5,
      notificationTypes: {
        priceDrops: true,
        priceIncreases: true,
        eventReminders: true,
        insights: true
      }
    };
    this.dailyNotificationCount = 0;
    this.lastResetDate = new Date().toDateString();
    
    this.init();
  }

  async init() {
    // Load user preferences from storage
    await this.loadPreferences();
    
    // Reset daily count if it's a new day
    this.resetDailyCountIfNeeded();
    
    // Request notification permission if not granted
    await this.requestPermission();
  }

  async loadPreferences() {
    try {
      const result = await chrome.storage.local.get(['notificationPreferences', 'dailyNotificationCount', 'lastResetDate']);
      
      if (result.notificationPreferences) {
        this.userPreferences = { ...this.userPreferences, ...result.notificationPreferences };
      }
      
      if (result.dailyNotificationCount !== undefined) {
        this.dailyNotificationCount = result.dailyNotificationCount;
      }
      
      if (result.lastResetDate) {
        this.lastResetDate = result.lastResetDate;
      }
    } catch (error) {
      console.error('Error loading notification preferences:', error);
    }
  }

  async savePreferences() {
    try {
      await chrome.storage.local.set({
        notificationPreferences: this.userPreferences,
        dailyNotificationCount: this.dailyNotificationCount,
        lastResetDate: this.lastResetDate
      });
    } catch (error) {
      console.error('Error saving notification preferences:', error);
    }
  }

  resetDailyCountIfNeeded() {
    const today = new Date().toDateString();
    if (this.lastResetDate !== today) {
      this.dailyNotificationCount = 0;
      this.lastResetDate = today;
      this.savePreferences();
    }
  }

  async requestPermission() {
    if (!chrome.notifications) {
      console.warn('Chrome notifications API not available');
      return false;
    }

    try {
      // Chrome extensions automatically have notification permission
      // But we can check if notifications are enabled in user preferences
      return this.userPreferences.enableNotifications;
    } catch (error) {
      console.error('Error requesting notification permission:', error);
      return false;
    }
  }

  isQuietHours() {
    const now = new Date();
    const currentHour = now.getHours();
    const { start, end } = this.userPreferences.quietHours;
    
    if (start > end) {
      // Quiet hours span midnight (e.g., 22:00 to 8:00)
      return currentHour >= start || currentHour < end;
    } else {
      // Quiet hours within same day
      return currentHour >= start && currentHour < end;
    }
  }

  canSendNotification(type) {
    // Check if notifications are enabled
    if (!this.userPreferences.enableNotifications) {
      return false;
    }

    // Check if this notification type is enabled
    if (!this.userPreferences.notificationTypes[type]) {
      return false;
    }

    // Check daily limit
    if (this.dailyNotificationCount >= this.userPreferences.maxDailyNotifications) {
      return false;
    }

    // Check quiet hours (except for urgent price drops)
    if (this.isQuietHours() && type !== 'urgentPriceDrop') {
      return false;
    }

    return true;
  }

  async sendNotification(options) {
    const { type, title, message, eventData, priority = 'normal' } = options;

    // Check if we can send this notification
    if (!this.canSendNotification(type)) {
      console.log(`Notification blocked: ${type} - ${title}`);
      return false;
    }

    try {
      const notificationId = `trufare_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      
      const notificationOptions = {
        type: 'basic',
        iconUrl: chrome.runtime.getURL('logos/icon48.png'),
        title: title,
        message: message,
        priority: priority === 'high' ? 2 : priority === 'low' ? 0 : 1,
        requireInteraction: priority === 'high',
        buttons: this.getNotificationButtons(type, eventData)
      };

      await chrome.notifications.create(notificationId, notificationOptions);
      
      // Increment daily count
      this.dailyNotificationCount++;
      await this.savePreferences();

      // Set up click handler
      this.setupNotificationClickHandler(notificationId, type, eventData);

      console.log(`Notification sent: ${type} - ${title}`);
      return true;

    } catch (error) {
      console.error('Error sending notification:', error);
      return false;
    }
  }

  getNotificationButtons(type, eventData) {
    const buttons = [];

    switch (type) {
      case 'priceDrops':
        buttons.push({ title: 'View Event' });
        if (eventData?.eventUrl) {
          buttons.push({ title: 'Open Tickets' });
        }
        break;
      case 'priceIncreases':
        buttons.push({ title: 'View Dashboard' });
        break;
      case 'eventReminders':
        buttons.push({ title: 'View Event' });
        buttons.push({ title: 'Set Reminder' });
        break;
      case 'insights':
        buttons.push({ title: 'View Details' });
        break;
    }

    return buttons.slice(0, 2); // Chrome supports max 2 buttons
  }

  setupNotificationClickHandler(notificationId, type, eventData) {
    const clickHandler = (clickedNotificationId, buttonIndex) => {
      if (clickedNotificationId !== notificationId) return;

      switch (type) {
        case 'priceDrops':
          if (buttonIndex === 0) {
            this.openDashboard();
          } else if (buttonIndex === 1 && eventData?.eventUrl) {
            this.openEventUrl(eventData.eventUrl);
          }
          break;
        case 'priceIncreases':
          this.openDashboard();
          break;
        case 'eventReminders':
          if (buttonIndex === 0) {
            this.openDashboard();
          }
          break;
        case 'insights':
          this.openDashboard();
          break;
      }

      // Clear the notification
      chrome.notifications.clear(notificationId);
    };

    // Handle button clicks
    chrome.notifications.onButtonClicked.addListener(clickHandler);
    
    // Handle notification click (no button)
    chrome.notifications.onClicked.addListener((clickedNotificationId) => {
      if (clickedNotificationId === notificationId) {
        this.openDashboard();
        chrome.notifications.clear(notificationId);
      }
    });

    // Auto-clear after 10 seconds for non-high priority notifications
    setTimeout(() => {
      chrome.notifications.clear(notificationId);
    }, 10000);
  }

  openDashboard() {
    chrome.tabs.create({
      url: chrome.runtime.getURL('dashboard/dashboard.html')
    });
  }

  openEventUrl(url) {
    chrome.tabs.create({ url });
  }

  // Specific notification methods
  async notifyPriceDrop(eventData, oldPrice, newPrice) {
    const savings = oldPrice - newPrice;
    const savingsPercent = ((savings / oldPrice) * 100).toFixed(1);
    
    return this.sendNotification({
      type: 'priceDrops',
      title: '🎉 Price Drop Alert!',
      message: `${eventData.event_title} dropped $${(savings/100).toFixed(2)} (${savingsPercent}%)`,
      eventData,
      priority: savings > 2000 ? 'high' : 'normal' // High priority for $20+ drops
    });
  }

  async notifyPriceIncrease(eventData, oldPrice, newPrice) {
    const increase = newPrice - oldPrice;
    const increasePercent = ((increase / oldPrice) * 100).toFixed(1);
    
    return this.sendNotification({
      type: 'priceIncreases',
      title: '⚠️ Price Increase',
      message: `${eventData.event_title} went up $${(increase/100).toFixed(2)} (${increasePercent}%)`,
      eventData,
      priority: 'low'
    });
  }

  async notifyEventReminder(eventData, daysUntil) {
    const timeText = daysUntil === 1 ? 'tomorrow' : `in ${daysUntil} days`;
    
    return this.sendNotification({
      type: 'eventReminders',
      title: '📅 Event Reminder',
      message: `${eventData.event_title} is ${timeText}`,
      eventData,
      priority: daysUntil <= 1 ? 'high' : 'normal'
    });
  }

  async notifyInsight(insight, eventData) {
    return this.sendNotification({
      type: 'insights',
      title: '💡 TruFare Insight',
      message: insight,
      eventData,
      priority: 'low'
    });
  }

  // Preference management
  async updatePreferences(newPreferences) {
    this.userPreferences = { ...this.userPreferences, ...newPreferences };
    await this.savePreferences();
  }

  getPreferences() {
    return { ...this.userPreferences };
  }
}

// Export for use in other scripts
if (typeof module !== 'undefined' && module.exports) {
  module.exports = NotificationService;
} else if (typeof window !== 'undefined') {
  // Browser environment - attach to window (only if window exists)
  window.NotificationService = NotificationService;
}

// ES Module export for use with import statements
export default NotificationService; 