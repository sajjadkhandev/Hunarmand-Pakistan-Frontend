import React, { createContext, useContext, useState } from 'react';

const LanguageContext = createContext(null);

const STORAGE_KEY = 'hunarmand_lang';

const DICTIONARY = {
  en: {
    home: 'Home',
    findWorkers: 'Find Workers',
    services: 'Services',
    howItWorks: 'How It Works',
    about: 'About',
    contact: 'Contact',
    messages: 'Messages',
    myBookings: 'My Bookings',
    myDashboard: 'My Dashboard',
    adminPortal: 'Admin Portal',
    login: 'Login',
    register: 'Register',
    logout: 'Logout',
    nearMe: 'Near Me (GPS)',
    heroTitle1: 'Har Hunar,',
    heroTitle2: 'Har Shehar,',
    heroTitle3: 'Aap Ke Qareeb.',
    heroSub:
      'Find trusted, CNIC-verified Plumbers, Electricians, AC Technicians, Carpenters, and Solar Experts across all cities of Pakistan.',
    searchBtn: 'Search',
  },
  ur: {
    home: 'ہوم',
    findWorkers: 'کاریگر تلاش کریں',
    services: 'سروسز',
    howItWorks: 'کیسے کام کرتا ہے',
    about: 'ہمارے بارے میں',
    contact: 'رابطہ',
    messages: 'پیغامات',
    myBookings: 'میری بکنگز',
    myDashboard: 'میرا ڈیش بورڈ',
    adminPortal: 'ایڈمن پورٹل',
    login: 'لاگ ان',
    register: 'رجسٹر',
    logout: 'لاگ آؤٹ',
    nearMe: 'میرے قریب (GPS)',
    heroTitle1: 'ہر ہنر،',
    heroTitle2: 'ہر شہر،',
    heroTitle3: 'آپ کے قریب۔',
    heroSub:
      'پاکستان کے ہر شہر میں تصدیق شدہ پلمبر، الیکٹریشن، اے سی ٹیکنیشن، کارپینٹر اور سولر ماہرین آسانی سے بک کریں۔',
    searchBtn: 'تلاش کریں',
  },
};

export const LanguageProvider = ({ children }) => {
  const [lang, setLang] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) || 'en';
    } catch {
      return 'en';
    }
  });

  const toggleLanguage = () => {
    setLang((prev) => {
      const next = prev === 'en' ? 'ur' : 'en';
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // ignore
      }
      return next;
    });
  };

  const t = (key) => DICTIONARY[lang]?.[key] || DICTIONARY.en[key] || key;

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
};
