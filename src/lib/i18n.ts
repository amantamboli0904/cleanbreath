import type { LanguageCode } from '../types/cleanbreath.ts';

export interface Translations {
  brand: string;
  navToday: string;
  navHomeMasks: string;
  navHomeShort: string;
  navImpact: string;
  navCommunity: string;
  navAsk: string;
  setupBtn: string;
  howIsAirTitle: string;
  whatToDoTitle: string;
  bestTimeOutside: string;
  worstTimeOutside: string;
  dailyPlanTitle: string;
  refreshAiPlan: string;
  whyThis: string;
  markDone: string;
  completed: string;
  equityBadge: string;
  listenPlan: string;
  stopAudio: string;
  kidsMode: string;
  darkMode: string;
  largeText: string;
  highContrast: string;
  simpleMode: string;
  breathScore: string;
  pm25Reduced: string;
  co2Saved: string;
  moneySaved: string;
  notMedicalAdvice: string;
}

export const TRANSLATIONS: Record<LanguageCode, Translations> = {
  en: {
    brand: 'CleanBreath',
    navToday: 'Today',
    navHomeMasks: 'Home & Masks',
    navHomeShort: 'Home',
    navImpact: 'Impact',
    navCommunity: 'Community',
    navAsk: 'Ask AI',
    setupBtn: 'Family Setup',
    howIsAirTitle: 'How is the air right now?',
    whatToDoTitle: 'What should we do today?',
    bestTimeOutside: 'Best window outside',
    worstTimeOutside: 'Worst smog window',
    dailyPlanTitle: 'Your Personalized Daily Plan',
    refreshAiPlan: 'Refresh AI Plan',
    whyThis: 'Why this?',
    markDone: 'Mark done',
    completed: 'Done',
    equityBadge: 'Equity Mode: Free & low-cost actions first',
    listenPlan: 'Read aloud',
    stopAudio: 'Stop audio',
    kidsMode: 'Kids Mode',
    darkMode: 'Theme',
    largeText: 'Large text',
    highContrast: 'High contrast',
    simpleMode: 'Simple View',
    breathScore: 'Household Breath Score',
    pm25Reduced: 'PM2.5 Exposure Reduced',
    co2Saved: 'CO2 Emissions Saved',
    moneySaved: 'Estimated Savings',
    notMedicalAdvice: 'Estimates are approximate guidance, not a medical diagnosis.',
  },
  hi: {
    brand: 'CleanBreath',
    navToday: 'आज की हवा',
    navHomeMasks: 'घर और मास्क',
    navHomeShort: 'घर',
    navImpact: 'प्रभाव',
    navCommunity: 'समुदाय',
    navAsk: 'AI से पूछें',
    setupBtn: 'परिवार प्रोफ़ाइल',
    howIsAirTitle: 'अभी हवा कैसी है?',
    whatToDoTitle: 'आज हमें क्या करना चाहिए?',
    bestTimeOutside: 'बाहर जाने का सबसे अच्छा समय',
    worstTimeOutside: 'सबसे ज़्यादा धुंध का समय',
    dailyPlanTitle: 'आपकी दैनिक सुरक्षा योजना',
    refreshAiPlan: 'AI प्लान अपडेट करें',
    whyThis: 'यह क्यों?',
    markDone: 'पूरा हुआ',
    completed: 'हो गया',
    equityBadge: 'इक्विटी मोड: मुफ्त और कम-खर्च उपाय पहले',
    listenPlan: 'सुनें',
    stopAudio: 'रोकें',
    kidsMode: 'किड्स मोड',
    darkMode: 'थीम',
    largeText: 'बड़ा टेक्स्ट',
    highContrast: 'हाई कंट्रास्ट',
    simpleMode: 'सरल मोड',
    breathScore: 'परिवार ब्रीथ स्कोर',
    pm25Reduced: 'PM2.5 बचाव',
    co2Saved: 'CO2 बचत',
    moneySaved: 'अनुमानित बचत',
    notMedicalAdvice: 'यह अनुमान केवल जानकारी के लिए हैं, चिकित्सीय निदान नहीं।',
  },
  mr: {
    brand: 'CleanBreath',
    navToday: 'आजची हवा',
    navHomeMasks: 'घर आणि मास्क',
    navHomeShort: 'घर',
    navImpact: 'प्रभाव',
    navCommunity: 'समुदाय',
    navAsk: 'AI ला विचारा',
    setupBtn: 'कुटुंब सेटअप',
    howIsAirTitle: 'सध्या हवा कशी आहे?',
    whatToDoTitle: 'आज काय करावे?',
    bestTimeOutside: 'बाहेर जाण्याची उत्तम वेळ',
    worstTimeOutside: 'जास्त प्रदूषणाची वेळ',
    dailyPlanTitle: 'तुमचा दैनंदिन कृती आराखडा',
    refreshAiPlan: 'AI प्लॅन अपडेट करा',
    whyThis: 'हे का?',
    markDone: 'पूर्ण केले',
    completed: 'पूर्ण',
    equityBadge: 'इक्विटी मोड: मोफत आणि कमी खर्चाचे उपाय प्राधान्याने',
    listenPlan: 'ऐका',
    stopAudio: 'थांबवा',
    kidsMode: 'किड्स मोड',
    darkMode: 'थीम',
    largeText: 'मोठा मजकूर',
    highContrast: 'हाय कॉन्ट्रास्ट',
    simpleMode: 'सोपा मोड',
    breathScore: 'कुटुंब ब्रीथ स्कोअर',
    pm25Reduced: 'PM2.5 घट',
    co2Saved: 'CO2 बचत',
    moneySaved: 'अंदाजे बचत',
    notMedicalAdvice: 'हे अंदाज केवळ मार्गदर्शनासाठी आहेत, वैद्यकीय निदान नाही.',
  },
};
