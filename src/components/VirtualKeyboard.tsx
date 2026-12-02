import React from 'react';
import { motion } from 'motion/react';
import { X, Delete, Space } from 'lucide-react';

interface VirtualKeyboardProps {
  onKeyClick: (key: string) => void;
  onDelete: () => void;
  onClose: () => void;
  language: 'gu' | 'sd' | 'en';
}

const GUJARATI_KEYS = [
  ['ક', 'ખ', 'ગ', 'ઘ', 'ઙ'],
  ['ચ', 'છ', 'જ', 'ઝ', 'ઞ'],
  ['ટ', 'ઠ', 'ડ', 'ઢ', 'ણ'],
  ['ત', 'થ', 'દ', 'ધ', 'ન'],
  ['પ', 'ફ', 'બ', 'ભ', 'મ'],
  ['ય', 'ર', 'લ', 'વ', 'શ', 'ષ', 'સ', 'હ'],
  ['અ', 'આ', 'ઇ', 'ઈ', 'ઉ', 'ઊ', 'એ', 'ઐ', 'ઓ', 'ઔ', 'અં', 'અઃ'],
  ['ા', 'િ', 'ી', 'ુ', 'ૂ', 'ે', 'ૈ', 'ો', 'ૌ', 'ં', 'ઃ', '્']
];

const SINDHI_DEVANAGARI_KEYS = [
  ['क', 'ख', 'ग', 'घ', 'ङ'],
  ['च', 'छ', 'ज', 'झ', 'ञ'],
  ['ट', 'ठ', 'ड', 'ढ', 'ण'],
  ['त', 'थ', 'द', 'ध', 'न'],
  ['प', 'फ', 'ब', 'भ', 'म'],
  ['य', 'र', 'ल', 'व', 'श', 'ष', 'स', 'ह'],
  ['अ', 'आ', 'इ', 'ई', 'उ', 'ऊ', 'ए', 'ऐ', 'ओ', 'औ', 'अं', 'अः'],
  ['ॻ', 'ॼ', 'ॾ', 'ॿ'],
  ['ा', 'ि', 'ी', 'ु', 'ू', 'े', 'ै', 'ो', 'ौ', 'ं', 'ः', '्']
];

export const VirtualKeyboard: React.FC<VirtualKeyboardProps> = ({ onKeyClick, onDelete, onClose, language }) => {
  const keys = language === 'gu' ? GUJARATI_KEYS : language === 'sd' ? SINDHI_DEVANAGARI_KEYS : [];

  if (keys.length === 0) return null;

  return (
    <motion.div
      initial={{ y: 100, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 100, opacity: 0 }}
      className="fixed bottom-28 left-1/2 -translate-x-1/2 w-[95%] max-w-2xl bg-indigo-950/75 backdrop-blur-2xl border border-white/25 rounded-3xl p-4 z-50 shadow-[0_20px_60px_rgba(10,14,52,0.75)]"
    >
      <div className="flex justify-between items-center mb-3 px-2">
        <span className="text-xs font-mono uppercase tracking-widest text-cyan-200/80">
          {language === 'gu' ? 'Gujarati Keyboard' : 'Sindhi Keyboard'}
        </span>
        <button
          onClick={onClose}
          className="p-1 hover:bg-white/15 rounded-full transition-colors"
        >
          <X size={18} className="text-white/70" />
        </button>
      </div>

      <div className="flex flex-col gap-2">
        {keys.map((row, i) => (
          <div key={i} className="flex justify-center gap-1 flex-wrap">
            {row.map(key => (
              <button
                key={key}
                onClick={() => onKeyClick(key)}
                className="w-10 h-10 md:w-12 md:h-12 flex items-center justify-center bg-white/10 hover:bg-cyan-400/25 border border-white/20 rounded-xl text-lg hover:text-cyan-200 transition-all active:scale-95"
              >
                {key}
              </button>
            ))}
          </div>
        ))}

        <div className="flex justify-center gap-2 mt-2">
          <button
            onClick={() => onKeyClick(' ')}
            className="flex-1 max-w-xs h-12 flex items-center justify-center bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl transition-all"
          >
            <Space size={20} className="text-white/40" />
          </button>
          <button
            onClick={onDelete}
            className="w-16 h-12 flex items-center justify-center bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/30 rounded-xl transition-all"
          >
            <Delete size={20} className="text-rose-400" />
          </button>
        </div>
      </div>
    </motion.div>
  );
};
