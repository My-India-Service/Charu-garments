import { assets } from "../assets/assets";

const AuthShell = ({
  eyebrow,
  title,
  subtitle,
  children,
  footer,
  highlights = [
    "Free store pickup",
    "Easy 7-day exchange",
    "Secure checkout",
  ],
}) => {
  return (
    <div className="auth-page relative py-8 sm:py-12">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-[radial-gradient(circle_at_top,_rgba(122,48,48,0.08),_transparent_62%)]" />

      <div className="auth-rise relative mx-auto grid w-full max-w-5xl overflow-hidden rounded-[28px] border border-[#E6DFD6] bg-[#FBF9F6] shadow-[0_24px_70px_rgba(28,25,23,0.08)] transition duration-300 hover:shadow-[0_28px_80px_rgba(28,25,23,0.12)] lg:grid-cols-[1.05fr_0.95fr]">
        <aside className="relative hidden overflow-hidden bg-[#1C1917] px-10 py-12 text-[#F4F0EA] lg:flex lg:flex-col lg:justify-between">
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#7A3030]/30 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-20 -left-10 h-64 w-64 rounded-full bg-white/5 blur-3xl" />
          <div className="pointer-events-none absolute inset-0 opacity-[0.12] [background-image:linear-gradient(rgba(244,240,234,0.18)_1px,transparent_1px),linear-gradient(90deg,rgba(244,240,234,0.18)_1px,transparent_1px)] [background-size:28px_28px]" />

          <div className="relative">
            <img
              src={assets.logo}
              alt="Charu Garments"
              className="h-16 w-16 rounded-2xl object-contain bg-[#F4F0EA] p-1.5 shadow-lg transition duration-300 hover:scale-105"
            />
            <p className="mt-8 text-[11px] uppercase tracking-[0.28em] text-[#C9BFB3]">
              Charu Garments
            </p>
            <h2 className="prata-regular mt-3 max-w-sm text-4xl leading-tight text-white">
              Style that feels like home.
            </h2>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#C9BFB3]">
              Sign in to track orders, save your details, and pick up where you left off.
            </p>
          </div>

          <ul className="relative mt-10 space-y-3">
            {highlights.map((item) => (
              <li
                key={item}
                className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-[#F4F0EA] transition duration-200 hover:border-white/20 hover:bg-white/10"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#C9A27A]" />
                {item}
              </li>
            ))}
          </ul>
        </aside>

        <div className="relative px-5 py-8 sm:px-10 sm:py-10">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <img
              src={assets.logo}
              alt="Charu Garments"
              className="h-14 w-14 rounded-2xl object-contain"
            />
            <div>
              <p className="text-[11px] uppercase tracking-[0.22em] text-[#8A8178]">
                Charu Garments
              </p>
              <p className="text-sm text-[#1C1917]">Welcome</p>
            </div>
          </div>

          {eyebrow && (
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#7A3030]">
              {eyebrow}
            </p>
          )}
          <h1 className="prata-regular mt-2 text-3xl text-[#1C1917] sm:text-[2.1rem]">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-2 max-w-md text-sm leading-relaxed text-[#8A8178]">
              {subtitle}
            </p>
          )}

          <div className="mt-8">{children}</div>
          {footer && <div className="mt-8">{footer}</div>}
        </div>
      </div>
    </div>
  );
};

export default AuthShell;
