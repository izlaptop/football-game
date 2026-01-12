import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger';
}

const Button: React.FC<ButtonProps> = ({ variant = 'primary', className = '', children, ...props }) => {
  const baseStyles = "px-6 py-2 rounded-lg font-bold transition-transform active:scale-95 disabled:opacity-50 shadow-md";
  const variants = {
    primary: "bg-blue-600 hover:bg-blue-500 text-white border-b-4 border-blue-800",
    secondary: "bg-gray-700 hover:bg-gray-600 text-white border-b-4 border-gray-900",
    danger: "bg-red-600 hover:bg-red-500 text-white border-b-4 border-red-800",
  };

  return (
    <button className={`${baseStyles} ${variants[variant]} ${className}`} {...props}>
      {children}
    </button>
  );
};

export default Button;
