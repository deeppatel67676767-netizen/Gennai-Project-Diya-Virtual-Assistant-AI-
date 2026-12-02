
export const speakOffline = (text: string, language: 'gu' | 'sd' | 'en' | 'hi') => {
  if (!window.speechSynthesis) return;

  const utterance = new SpeechSynthesisUtterance(text);
  
  // Map our language codes to browser BCP 47 tags
  const langMap: Record<string, string> = {
    'gu': 'gu-IN',
    'sd': 'sd-IN',
    'en': 'en-IN',
    'hi': 'hi-IN'
  };

  utterance.lang = langMap[language] || 'en-IN';
  utterance.rate = 1;
  utterance.pitch = 1.1; // Make it sound a bit more feminine/Diya-like

  // Find a female voice if possible
  const voices = window.speechSynthesis.getVoices();
  const femaleVoice = voices.find(v => v.lang.startsWith(utterance.lang) && (v.name.toLowerCase().includes('female') || v.name.toLowerCase().includes('google')));
  
  if (femaleVoice) {
    utterance.voice = femaleVoice;
  }

  window.speechSynthesis.speak(utterance);
};
