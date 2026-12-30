import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const en = {
  home: 'Home', movies: 'Movies', tvShows: 'TV Shows', genres: 'Genres', search: 'Search', profile: 'Profile', signIn: 'Sign in', signOut: 'Sign out', admin: 'Admin',
  trending: 'Trending now', popularMovies: 'Popular movies', latestMovies: 'Latest movies', topRated: 'Top rated', popularTv: 'Popular TV shows', latestTv: 'Latest TV shows', continueWatching: 'Continue watching', recommended: 'Recommended for you', browseGenres: 'Browse by genre',
  heroKicker: 'MOVIETOWN ORIGINAL DISCOVERY', watchNow: 'Watch now', moreInfo: 'More info', viewAll: 'View all', loading: 'Loading your cinema…', noResults: 'No titles found', tryDifferent: 'Try a different search or filter.',
  searchTitle: 'Find your next story', searchPlaceholder: 'Search movies and TV shows…', type: 'Type', all: 'All', movie: 'Movie', tv: 'TV show', releaseYear: 'Release year', rating: 'Minimum rating', language: 'Original language', any: 'Any', apply: 'Apply filters', clear: 'Clear filters',
  loginTitle: 'Welcome back', loginSubtitle: 'Sign in to pick up where you left off.', registerTitle: 'Create your account', registerSubtitle: 'Your watchlist, history and recommendations in one place.', name: 'Name', email: 'Email', password: 'Password', confirmPassword: 'Confirm password', createAccount: 'Create account', forgotPassword: 'Forgot password?', noAccount: 'New to MovieTown?', haveAccount: 'Already have an account?',
  resetTitle: 'Reset your password', resetSubtitle: 'Enter your email and we will send a six-digit code.', sendCode: 'Send reset code', verifyTitle: 'Check your inbox', otp: 'Six-digit code', newPassword: 'New password', resetPassword: 'Update password', backToLogin: 'Back to sign in',
  myWatchlist: 'My watchlist', watchHistory: 'Watch history', recentlyViewed: 'Recently viewed', favoriteGenres: 'Favorite genres', editProfile: 'Edit profile', changePassword: 'Change password', currentPassword: 'Current password', saveChanges: 'Save changes', noWatchlist: 'Your watchlist is ready for a first pick.', noHistory: 'Start exploring to build your watch history.',
  about: 'About us', contact: 'Contact us', faq: 'FAQ', terms: 'Terms & Conditions', privacy: 'Privacy Policy', sendMessage: 'Send message', subject: 'Subject', message: 'Message', messageSent: 'Message sent. We will be in touch soon.',
  dashboard: 'Dashboard', analytics: 'Analytics', embedSources: 'Embed sources', userManagement: 'User management', contactMessages: 'Contact messages', totalUsers: 'Total users', totalViews: 'Total views', watchActivity: 'Watch activity', userGrowth: 'User growth', popularContent: 'Popular content', addSource: 'Add source', sourceName: 'Source name', url: 'Embed URL', priority: 'Priority', active: 'Active', actions: 'Actions', delete: 'Delete', save: 'Save',
  notFound: 'This scene is missing', notFoundText: 'The page you are looking for has moved or never existed.', backHome: 'Back to home', accessDenied: 'Access denied', accessDeniedText: 'Your account does not have permission to view this page.', serverError: 'Something went wrong', serverErrorText: 'Please try again in a moment.',
};
const hi = {
  home: 'होम', movies: 'फ़िल्में', tvShows: 'टीवी शो', genres: 'श्रेणियाँ', search: 'खोज', profile: 'प्रोफ़ाइल', signIn: 'साइन इन', signOut: 'साइन आउट', admin: 'एडमिन',
  trending: 'अभी ट्रेंडिंग', popularMovies: 'लोकप्रिय फ़िल्में', latestMovies: 'नई फ़िल्में', topRated: 'सबसे अच्छी रेटिंग', popularTv: 'लोकप्रिय टीवी शो', latestTv: 'नए टीवी शो', continueWatching: 'देखना जारी रखें', recommended: 'आपके लिए सुझाव', browseGenres: 'श्रेणी के अनुसार देखें',
  heroKicker: 'MOVIETOWN डिस्कवरी', watchNow: 'अभी देखें', moreInfo: 'और जानकारी', viewAll: 'सभी देखें', loading: 'आपका सिनेमा लोड हो रहा है…', noResults: 'कोई टाइटल नहीं मिला', tryDifferent: 'कोई अलग खोज या फ़िल्टर आज़माएँ।',
  searchTitle: 'अगली कहानी खोजें', searchPlaceholder: 'फ़िल्में और टीवी शो खोजें…', type: 'प्रकार', all: 'सभी', movie: 'फ़िल्म', tv: 'टीवी शो', releaseYear: 'रिलीज़ वर्ष', rating: 'न्यूनतम रेटिंग', language: 'मूल भाषा', any: 'कोई भी', apply: 'फ़िल्टर लागू करें', clear: 'फ़िल्टर हटाएँ',
  loginTitle: 'फिर से स्वागत है', loginSubtitle: 'जहाँ छोड़ा था वहीं से देखें।', registerTitle: 'अपना खाता बनाएँ', registerSubtitle: 'अपनी watchlist, इतिहास और सुझाव एक जगह।', name: 'नाम', email: 'ईमेल', password: 'पासवर्ड', confirmPassword: 'पासवर्ड पुष्टि', createAccount: 'खाता बनाएँ', forgotPassword: 'पासवर्ड भूल गए?', noAccount: 'MovieTown पर नए हैं?', haveAccount: 'पहले से खाता है?',
  resetTitle: 'पासवर्ड रीसेट करें', resetSubtitle: 'अपना ईमेल डालें, हम छह अंकों का कोड भेजेंगे।', sendCode: 'कोड भेजें', verifyTitle: 'अपना इनबॉक्स देखें', otp: 'छह अंकों का कोड', newPassword: 'नया पासवर्ड', resetPassword: 'पासवर्ड अपडेट करें', backToLogin: 'साइन इन पर वापस',
  myWatchlist: 'मेरी watchlist', watchHistory: 'देखने का इतिहास', recentlyViewed: 'हाल ही में देखे गए', favoriteGenres: 'पसंदीदा श्रेणियाँ', editProfile: 'प्रोफ़ाइल संपादित करें', changePassword: 'पासवर्ड बदलें', currentPassword: 'वर्तमान पासवर्ड', saveChanges: 'बदलाव सहेजें', noWatchlist: 'आपकी watchlist के लिए पहला चुनाव तैयार है।', noHistory: 'खोज शुरू करें और अपना इतिहास बनाएँ।',
  about: 'हमारे बारे में', contact: 'संपर्क', faq: 'अक्सर पूछे जाने वाले प्रश्न', terms: 'नियम और शर्तें', privacy: 'गोपनीयता नीति', sendMessage: 'संदेश भेजें', subject: 'विषय', message: 'संदेश', messageSent: 'संदेश भेज दिया गया। हम जल्द संपर्क करेंगे।',
  dashboard: 'डैशबोर्ड', analytics: 'विश्लेषण', embedSources: 'एम्बेड स्रोत', userManagement: 'उपयोगकर्ता प्रबंधन', contactMessages: 'संपर्क संदेश', totalUsers: 'कुल उपयोगकर्ता', totalViews: 'कुल दृश्य', watchActivity: 'देखने की गतिविधि', userGrowth: 'उपयोगकर्ता वृद्धि', popularContent: 'लोकप्रिय सामग्री', addSource: 'स्रोत जोड़ें', sourceName: 'स्रोत नाम', url: 'एम्बेड URL', priority: 'प्राथमिकता', active: 'सक्रिय', actions: 'क्रियाएँ', delete: 'हटाएँ', save: 'सहेजें',
  notFound: 'यह दृश्य गायब है', notFoundText: 'आप जिस पेज को खोज रहे हैं वह हट गया है या कभी मौजूद नहीं था।', backHome: 'होम पर वापस', accessDenied: 'पहुँच अस्वीकृत', accessDeniedText: 'आपके खाते के पास इस पेज को देखने की अनुमति नहीं है।', serverError: 'कुछ गलत हो गया', serverErrorText: 'कृपया कुछ देर बाद फिर प्रयास करें।',
};
const pa = {
  home: 'ਹੋਮ', movies: 'ਫ਼ਿਲਮਾਂ', tvShows: 'ਟੀਵੀ ਸ਼ੋ', genres: 'ਸ਼੍ਰੇਣੀਆਂ', search: 'ਖੋਜ', profile: 'ਪ੍ਰੋਫਾਈਲ', signIn: 'ਸਾਈਨ ਇਨ', signOut: 'ਸਾਈਨ ਆਉਟ', admin: 'ਐਡਮਿਨ',
  trending: 'ਹੁਣ ਟ੍ਰੈਂਡਿੰਗ', popularMovies: 'ਲੋਕਪ੍ਰਿਯ ਫ਼ਿਲਮਾਂ', latestMovies: 'ਨਵੀਆਂ ਫ਼ਿਲਮਾਂ', topRated: 'ਸਭ ਤੋਂ ਵਧੀਆ ਰੇਟਿੰਗ', popularTv: 'ਲੋਕਪ੍ਰਿਯ ਟੀਵੀ ਸ਼ੋ', latestTv: 'ਨਵੇਂ ਟੀਵੀ ਸ਼ੋ', continueWatching: 'ਦੇਖਣਾ ਜਾਰੀ ਰੱਖੋ', recommended: 'ਤੁਹਾਡੇ ਲਈ ਸੁਝਾਅ', browseGenres: 'ਸ਼੍ਰੇਣੀ ਅਨੁਸਾਰ ਵੇਖੋ',
  heroKicker: 'MOVIETOWN ਡਿਸਕਵਰੀ', watchNow: 'ਹੁਣ ਵੇਖੋ', moreInfo: 'ਹੋਰ ਜਾਣਕਾਰੀ', viewAll: 'ਸਭ ਵੇਖੋ', loading: 'ਤੁਹਾਡਾ ਸਿਨੇਮਾ ਲੋਡ ਹੋ ਰਿਹਾ ਹੈ…', noResults: 'ਕੋਈ ਟਾਈਟਲ ਨਹੀਂ ਮਿਲਿਆ', tryDifferent: 'ਕੋਈ ਵੱਖਰੀ ਖੋਜ ਜਾਂ ਫਿਲਟਰ ਅਜ਼ਮਾਓ।',
  searchTitle: 'ਅਗਲੀ ਕਹਾਣੀ ਲੱਭੋ', searchPlaceholder: 'ਫ਼ਿਲਮਾਂ ਅਤੇ ਟੀਵੀ ਸ਼ੋ ਖੋਜੋ…', type: 'ਕਿਸਮ', all: 'ਸਭ', movie: 'ਫ਼ਿਲਮ', tv: 'ਟੀਵੀ ਸ਼ੋ', releaseYear: 'ਰਿਲੀਜ਼ ਸਾਲ', rating: 'ਘੱਟੋ-ਘੱਟ ਰੇਟਿੰਗ', language: 'ਮੂਲ ਭਾਸ਼ਾ', any: 'ਕੋਈ ਵੀ', apply: 'ਫਿਲਟਰ ਲਾਗੂ ਕਰੋ', clear: 'ਫਿਲਟਰ ਸਾਫ਼ ਕਰੋ',
  loginTitle: 'ਫਿਰ ਤੋਂ ਸਵਾਗਤ ਹੈ', loginSubtitle: 'ਜਿੱਥੇ ਛੱਡਿਆ ਸੀ ਉੱਥੇ ਤੋਂ ਵੇਖੋ।', registerTitle: 'ਆਪਣਾ ਖਾਤਾ ਬਣਾਓ', registerSubtitle: 'ਆਪਣੀ watchlist, ਇਤਿਹਾਸ ਅਤੇ ਸੁਝਾਅ ਇੱਕ ਥਾਂ।', name: 'ਨਾਮ', email: 'ਈਮੇਲ', password: 'ਪਾਸਵਰਡ', confirmPassword: 'ਪਾਸਵਰਡ ਪੁਸ਼ਟੀ', createAccount: 'ਖਾਤਾ ਬਣਾਓ', forgotPassword: 'ਪਾਸਵਰਡ ਭੁੱਲ ਗਏ?', noAccount: 'MovieTown ‘ਤੇ ਨਵੇਂ ਹੋ?', haveAccount: 'ਪਹਿਲਾਂ ਖਾਤਾ ਹੈ?',
  resetTitle: 'ਪਾਸਵਰਡ ਰੀਸੈੱਟ ਕਰੋ', resetSubtitle: 'ਆਪਣਾ ਈਮੇਲ ਲਿਖੋ, ਅਸੀਂ ਛੇ ਅੰਕਾਂ ਦਾ ਕੋਡ ਭੇਜਾਂਗੇ।', sendCode: 'ਕੋਡ ਭੇਜੋ', verifyTitle: 'ਆਪਣਾ ਇਨਬਾਕਸ ਵੇਖੋ', otp: 'ਛੇ ਅੰਕਾਂ ਦਾ ਕੋਡ', newPassword: 'ਨਵਾਂ ਪਾਸਵਰਡ', resetPassword: 'ਪਾਸਵਰਡ ਅਪਡੇਟ ਕਰੋ', backToLogin: 'ਸਾਈਨ ਇਨ ‘ਤੇ ਵਾਪਸ',
  myWatchlist: 'ਮੇਰੀ watchlist', watchHistory: 'ਵੇਖਣ ਦਾ ਇਤਿਹਾਸ', recentlyViewed: 'ਹਾਲ ਹੀ ਵਿੱਚ ਵੇਖੇ', favoriteGenres: 'ਪਸੰਦੀਦਾ ਸ਼੍ਰੇਣੀਆਂ', editProfile: 'ਪ੍ਰੋਫਾਈਲ ਸੰਪਾਦਿਤ ਕਰੋ', changePassword: 'ਪਾਸਵਰਡ ਬਦਲੋ', currentPassword: 'ਮੌਜੂਦਾ ਪਾਸਵਰਡ', saveChanges: 'ਬਦਲਾਅ ਸੁਰੱਖਿਅਤ ਕਰੋ', noWatchlist: 'ਤੁਹਾਡੀ watchlist ਲਈ ਪਹਿਲਾ ਚੋਣ ਤਿਆਰ ਹੈ।', noHistory: 'ਖੋਜ ਸ਼ੁਰੂ ਕਰੋ ਅਤੇ ਆਪਣਾ ਇਤਿਹਾਸ ਬਣਾਓ।',
  about: 'ਸਾਡੇ ਬਾਰੇ', contact: 'ਸੰਪਰਕ', faq: 'ਅਕਸਰ ਪੁੱਛੇ ਜਾਂਦੇ ਸਵਾਲ', terms: 'ਨਿਯਮ ਤੇ ਸ਼ਰਤਾਂ', privacy: 'ਗੋਪਨੀਯਤਾ ਨੀਤੀ', sendMessage: 'સંદੇਸ਼ ਭੇਜੋ', subject: 'ਵਿਸ਼ਾ', message: 'સંદੇਸ਼', messageSent: 'સંદੇਸ਼ ਭੇਜ ਦਿੱਤਾ ਗਿਆ। ਅਸੀਂ ਜਲਦੀ ਸੰਪਰਕ ਕਰਾਂਗੇ।',
  dashboard: 'ਡੈਸ਼ਬੋਰਡ', analytics: 'ਵਿਸ਼ਲੇਸ਼ਣ', embedSources: 'ਐਮਬੇਡ ਸਰੋਤ', userManagement: 'ਉਪਭੋਗਤਾ ਪ੍ਰਬੰਧਨ', contactMessages: 'ਸੰਪਰਕ ਸੁਨੇਹੇ', totalUsers: 'ਕੁੱਲ੍ਹ ਉਪਭੋਗਤਾ', totalViews: 'ਕੁੱਲ੍ਹ ਦ੍ਰਿਸ਼', watchActivity: 'ਵੇਖਣ ਦੀ ਗਤੀਵਿਧੀ', userGrowth: 'ਉਪਭੋਗਤਾ ਵਾਧਾ', popularContent: 'ਲੋਕਪ੍ਰਿਯ ਸਮੱਗਰੀ', addSource: 'ਸਰੋਤ ਜੋੜੋ', sourceName: 'ਸਰੋਤ ਨਾਮ', url: 'ਐਮਬੇਡ URL', priority: 'ਪ੍ਰਾਥਮਿਕਤਾ', active: 'ਸਰਗਰਮ', actions: 'ਕਾਰਵਾਈਆਂ', delete: 'ਮਿਟਾਓ', save: 'ਸੁਰੱਖਿਅਤ ਕਰੋ',
  notFound: 'ਇਹ ਦ੍ਰਿਸ਼ ਗੁੰਮ ਹੈ', notFoundText: 'ਤੁਸੀਂ ਜਿਸ ਪੰਨੇ ਨੂੰ ਖੋਜ ਰਹੇ ਹੋ ਉਹ ਹਟ ਗਿਆ ਹੈ ਜਾਂ ਕਦੇ ਮੌਜੂਦ ਨਹੀਂ ਸੀ।', backHome: 'ਹੋਮ ‘ਤੇ ਵਾਪਸ', accessDenied: 'ਪਹੁਂਚ ਅਸਵੀਕਾਰ', accessDeniedText: 'ਤੁਹਾਡੇ ਖਾਤੇ ਕੋਲ ਇਸ ਪੰਨੇ ਨੂੰ ਦੇਖਣ ਦੀ ਆਗਿਆ ਨਹੀਂ ਹੈ।', serverError: 'ਕੁੱਝ ਗਲਤ ਹੋ ਗਿਆ', serverErrorText: 'ਕਿਰਪਾ ਕਰਕੇ ਕੁਝ ਦੇਰ ਬਾਅਦ ਫਿਰ ਕੋਸ਼ਿਸ਼ ਕਰੋ।',
};
const dictionaries = { en, hi, pa };
const I18nContext = createContext(null);

export function I18nProvider({ children }) {
  const [language, setLanguage] = useState(() => localStorage.getItem('movietown-language') || 'en');
  useEffect(() => { localStorage.setItem('movietown-language', language); document.documentElement.lang = language; }, [language]);
  const value = useMemo(() => ({
    language, setLanguage,
    t: (key) => dictionaries[language]?.[key] || en[key] || key,
  }), [language]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
export function useI18n() { return useContext(I18nContext) || { language: 'en', setLanguage: () => {}, t: (key) => en[key] || key }; }
