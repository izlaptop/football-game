import React from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
    label: string;
}

const Input: React.FC<InputProps> = ({ label, className = '', ...props }) => {
  return (
    <div className="flex flex-col gap-1 w-full">
        <label className="text-sm font-semibold text-slate-300 ml-1">{label}</label>
        <input 
            className={`bg-slate-800 border border-slate-600 rounded-lg px-4 py-2 text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all ${className}`}
            {...props} 
        />
    </div>
  );
};

export default Input;
