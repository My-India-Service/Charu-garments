import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

const AuthField = ({
  id,
  label,
  icon: Icon,
  type = "text",
  value,
  onChange,
  required,
  autoComplete,
  uppercase,
  hint,
}) => {
  const [show, setShow] = useState(false);
  const isPassword = type === "password";

  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={id}
        className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8A8178]"
      >
        {label}
      </label>
      <div className="group relative">
        {Icon && (
          <Icon
            size={16}
            strokeWidth={1.75}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8A8178] transition-colors duration-200 group-focus-within:text-[#1C1917]"
          />
        )}
        <input
          id={id}
          type={isPassword && show ? "text" : type}
          value={value}
          onChange={onChange}
          required={required}
          autoComplete={autoComplete}
          className={`w-full rounded-2xl border border-[#E6DFD6] bg-white py-3.5 text-sm text-[#1C1917] outline-none transition-all duration-200 placeholder:text-[#B5ADA4] hover:border-[#C9BFB3] hover:bg-[#FFFdfb] focus:border-[#1C1917] focus:bg-white focus:shadow-[0_0_0_4px_rgba(28,25,23,0.06)] ${
            Icon ? "pl-11" : "pl-4"
          } ${isPassword ? "pr-11" : "pr-4"} ${uppercase ? "uppercase tracking-[0.12em]" : ""}`}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShow((open) => !open)}
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#8A8178] transition-colors duration-200 hover:bg-[#F4F0EA] hover:text-[#1C1917]"
            aria-label={show ? "Hide password" : "Show password"}
          >
            {show ? <EyeOff size={16} strokeWidth={1.75} /> : <Eye size={16} strokeWidth={1.75} />}
          </button>
        )}
      </div>
      {hint && <p className="pl-1 text-xs leading-relaxed text-[#8A8178]">{hint}</p>}
    </div>
  );
};

export default AuthField;
