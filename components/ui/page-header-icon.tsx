import React from "react";

export type PageHeaderIconVariant =
  | "dashboard"
  | "transactions"
  | "reports"
  | "budgets"
  | "categories"
  | "wallets"
  | "recurring"
  | "settings"
  | "templates"
  | "add"
  | "edit"
  | "more";

type PageHeaderIconProps = {
  variant: PageHeaderIconVariant;
  size?: number;
  className?: string;
};

/** Uses CSS background gradients + solid SVG fills so route swaps never drop url(#id) gradients. */
export default function PageHeaderIcon({
  variant,
  size = 38,
  className = "",
}: PageHeaderIconProps) {
  const renderGlyph = () => {
    switch (variant) {
      case "dashboard":
        return (
          <>
            <rect x="20" y="21" width="32" height="32" rx="8" fill="#ffffff" />
            <rect x="20" y="59" width="32" height="20" rx="7" fill="#e6f4ec" fillOpacity="0.9" />
            <rect x="58" y="21" width="22" height="58" rx="8" fill="#4edea3" />
            <circle cx="69" cy="34" r="4" fill="#07281c" fillOpacity="0.65" />
          </>
        );
      case "transactions":
        return (
          <>
            <path
              d="M23 24C23 20.6863 25.6863 18 29 18H67C70.3137 18 73 20.6863 73 24V76C73 79.3137 70.3137 82 67 82H29C25.6863 82 23 79.3137 23 76V24Z"
              fill="#ffffff"
            />
            <line x1="33" y1="33" x2="62" y2="33" stroke="#114232" strokeOpacity="0.28" strokeWidth="4" strokeLinecap="round" />
            <line x1="33" y1="45" x2="54" y2="45" stroke="#114232" strokeOpacity="0.22" strokeWidth="4" strokeLinecap="round" />
            <circle cx="64" cy="64" r="17" fill="#34d399" />
            <path
              d="M57 60H71M71 60L67 56M71 68H57M57 68L61 72"
              stroke="#064e3b"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        );
      case "reports":
        return (
          <>
            <rect x="21" y="54" width="14" height="24" rx="5" fill="#e6f4ec" fillOpacity="0.82" />
            <rect x="43" y="42" width="14" height="36" rx="5" fill="#ffffff" />
            <rect x="65" y="28" width="14" height="50" rx="5" fill="#34d399" />
            <path
              d="M24 41L46 27L60 32L76 19"
              stroke="#a7f3d0"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="76" cy="19" r="5" fill="#ffffff" />
          </>
        );
      case "budgets":
        return (
          <>
            <circle cx="50" cy="50" r="28" stroke="#ffffff" strokeOpacity="0.28" strokeWidth="9" />
            <path
              d="M50 22A28 28 0 1 1 25.5 63.5"
              stroke="#4edea3"
              strokeWidth="9"
              strokeLinecap="round"
            />
            <circle cx="50" cy="50" r="13" fill="#ffffff" />
            <circle cx="50" cy="50" r="5.5" fill="#10b981" />
          </>
        );
      case "categories":
        return (
          <>
            <path
              d="M42 20H72C76.4183 20 80 23.5817 80 28V58L58 80L28 50L42 20Z"
              fill="#34d399"
              fillOpacity="0.92"
            />
            <path
              d="M20 29C20 24.5817 23.5817 21 28 21H52L76 45L54 67L20 33V29Z"
              transform="translate(0 12)"
              fill="#ffffff"
            />
            <circle cx="33" cy="44" r="4.5" fill="#114232" />
          </>
        );
      case "wallets":
        return (
          <>
            <rect x="20" y="25" width="52" height="16" rx="6" fill="#34d399" fillOpacity="0.88" />
            <rect x="19" y="32" width="62" height="45" rx="11" fill="#ffffff" />
            <rect x="55" y="46" width="26" height="17" rx="7" fill="#6ee7b7" />
            <circle cx="65" cy="54.5" r="3.6" fill="#064e3b" />
          </>
        );
      case "recurring":
        return (
          <>
            <rect x="21" y="26" width="54" height="50" rx="10" fill="#ffffff" />
            <rect x="21" y="26" width="54" height="15" rx="6" fill="#d1fae5" />
            <line x1="35" y1="20" x2="35" y2="30" stroke="#ffffff" strokeWidth="5" strokeLinecap="round" />
            <line x1="61" y1="20" x2="61" y2="30" stroke="#ffffff" strokeWidth="5" strokeLinecap="round" />
            <circle cx="66" cy="64" r="16" fill="#34d399" />
            <path
              d="M60 61A7 7 0 0 1 72 61M72 67A7 7 0 0 1 60 67"
              stroke="#064e3b"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
          </>
        );
      case "settings":
        return (
          <>
            <line x1="23" y1="32" x2="77" y2="32" stroke="#ffffff" strokeOpacity="0.4" strokeWidth="6" strokeLinecap="round" />
            <line x1="23" y1="50" x2="77" y2="50" stroke="#ffffff" strokeOpacity="0.4" strokeWidth="6" strokeLinecap="round" />
            <line x1="23" y1="68" x2="77" y2="68" stroke="#ffffff" strokeOpacity="0.4" strokeWidth="6" strokeLinecap="round" />
            <circle cx="38" cy="32" r="8" fill="#ffffff" />
            <circle cx="62" cy="50" r="8" fill="#4edea3" />
            <circle cx="42" cy="68" r="8" fill="#ffffff" />
          </>
        );
      case "templates":
        return (
          <>
            <rect x="30" y="20" width="48" height="48" rx="11" fill="#34d399" fillOpacity="0.45" />
            <rect x="21" y="29" width="50" height="51" rx="12" fill="#ffffff" />
            <path
              d="M50 38L37 56H47L43 70L57 52H47L50 38Z"
              fill="#34d399"
              stroke="#064e3b"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          </>
        );
      case "add":
        return (
          <>
            <rect x="22" y="21" width="50" height="58" rx="11" fill="#ffffff" />
            <line x1="33" y1="35" x2="57" y2="35" stroke="#114232" strokeOpacity="0.28" strokeWidth="4" strokeLinecap="round" />
            <line x1="33" y1="47" x2="49" y2="47" stroke="#114232" strokeOpacity="0.22" strokeWidth="4" strokeLinecap="round" />
            <circle cx="65" cy="65" r="17" fill="#34d399" />
            <path
              d="M65 56V74M56 65H74"
              stroke="#064e3b"
              strokeWidth="4.2"
              strokeLinecap="round"
            />
          </>
        );
      case "edit":
        return (
          <>
            <rect x="21" y="22" width="50" height="56" rx="11" fill="#ffffff" />
            <line x1="32" y1="36" x2="56" y2="36" stroke="#114232" strokeOpacity="0.28" strokeWidth="4" strokeLinecap="round" />
            <line x1="32" y1="48" x2="46" y2="48" stroke="#114232" strokeOpacity="0.22" strokeWidth="4" strokeLinecap="round" />
            <path
              d="M49 69L52 57L71 38C73.2 35.8 76.8 35.8 79 38C81.2 40.2 81.2 43.8 79 46L60 65L49 69Z"
              fill="#4edea3"
              stroke="#07281c"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
          </>
        );
      case "more":
        return (
          <>
            <circle cx="48" cy="37" r="13" fill="#ffffff" />
            <path
              d="M24 74C24 61.5 34.5 54 48 54C61.5 54 72 61.5 72 74"
              fill="#ffffff"
            />
            <circle cx="71" cy="67" r="13" fill="#34d399" />
            <path
              d="M65.5 67L69.5 71L77 63"
              stroke="#064e3b"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        );
    }
  };

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden ${className}`}
      style={{
        width: size,
        height: size,
        borderRadius: "24%",
        background: "linear-gradient(145deg, #185a43 0%, #114232 52%, #071f16 100%)",
        boxShadow: "inset 0 0 0 1px rgba(255, 255, 255, 0.14), 0 2px 6px rgba(17, 66, 50, 0.16)",
      }}
      aria-hidden="true"
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="block h-full w-full"
      >
        {renderGlyph()}
      </svg>
    </span>
  );
}
