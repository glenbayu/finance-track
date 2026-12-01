import Link from "next/link";
import { mobileDockItems, type AppNavKey, withMonth } from "@/components/layout/app-nav";
import styles from "@/components/layout/mobile-bottom-dock.module.css";

type MobileBottomDockProps = {
  activeNav: AppNavKey | null;
  month?: string;
};

/**
 * Floating mobile capsule navigation bar with a fixed-width S-wave cradle
 * centered beneath the primary `+` quick-add action.
 */
export default function MobileBottomDock({ activeNav, month }: MobileBottomDockProps) {
  return (
    <div className={styles.dockWrap}>
      <div className={styles.dockBg} aria-hidden="true">
        <div className={`${styles.wing} ${styles.wingLeft}`} />
        <svg
          width="132"
          height="62"
          viewBox="0 0 132 62"
          fill="none"
          className={styles.waveSvg}
        >
          <path
            d="M 0 0.5 L 12 0.5 C 28 0.5, 32 10, 38 22 C 43.5 33, 53 37.5, 66 37.5 C 79 37.5, 88.5 33, 94 22 C 100 10, 104 0.5, 120 0.5 L 132 0.5 L 132 61.5 L 0 61.5 Z"
            fill="var(--dock-surface)"
          />
          <path
            d="M 0 0.5 L 12 0.5 C 28 0.5, 32 10, 38 22 C 43.5 33, 53 37.5, 66 37.5 C 79 37.5, 88.5 33, 94 22 C 100 10, 104 0.5, 120 0.5 L 132 0.5"
            stroke="var(--dock-border)"
            strokeWidth="1"
            fill="none"
          />
          <path d="M 0 61.5 L 132 61.5" stroke="var(--dock-border)" strokeWidth="1" />
        </svg>
        <div className={`${styles.wing} ${styles.wingRight}`} />
      </div>

      <nav className={styles.dockNav} aria-label="Navigasi cepat">
        {mobileDockItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeNav ? item.activeWhen.includes(activeNav) : false;
          const linkClassName = [
            styles.dockLink,
            item.primary ? styles.dockLinkPrimary : "",
            !item.primary && isActive ? styles.dockLinkActive : "",
          ]
            .filter(Boolean)
            .join(" ");

          return (
            <Link
              key={item.key}
              href={withMonth(item.path, month)}
              aria-current={isActive ? "page" : undefined}
              aria-label={item.label}
              title={item.label}
              className={linkClassName}
            >
              {item.primary ? (
                <span className={styles.primaryFab}>
                  <Icon size={22} />
                </span>
              ) : (
                <Icon size={20} />
              )}
              <span className="sr-only">{item.label}</span>
              {isActive ? <span className={styles.activeDot} aria-hidden="true" /> : null}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
