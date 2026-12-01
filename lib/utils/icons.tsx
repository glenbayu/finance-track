import {
  ArrowLeftRight,
  Banknote,
  Briefcase,
  Car,
  Coffee,
  DollarSign,
  Gamepad2,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  PiggyBank,
  Receipt,
  RefreshCw,
  ShoppingBag,
  Sliders,
  Tag,
  TrendingDown,
  TrendingUp,
  Tv,
  Users,
  Utensils,
} from "lucide-react";
import type { ReactNode } from "react";

export type CategoryVisuals = {
  icon: ReactNode;
  bg: string;
  colorClass: string;
};

export function getCategoryVisuals(
  name: string,
  type: string,
  size = 15,
): CategoryVisuals {
  const cleanName = (name || "").toLowerCase();

  if (type === "transfer") {
    return {
      icon: <ArrowLeftRight size={size} className="text-[var(--lk-text-muted)]" />,
      bg: "bg-[var(--lk-surface-raised)]",
      colorClass: "text-[var(--lk-text-muted)]",
    };
  }

  if (type === "adjustment") {
    return {
      icon: <Sliders size={size} className="text-[var(--lk-text-muted)]" />,
      bg: "bg-[var(--lk-surface-raised)]",
      colorClass: "text-[var(--lk-text-muted)]",
    };
  }

  if (cleanName.includes("sisa uang") || cleanName.includes("defisit") || cleanName.includes("rollover")) {
    return {
      icon: <RefreshCw size={size} className="text-[var(--lk-text-muted)]" />,
      bg: "bg-[var(--lk-surface-raised)]",
      colorClass: "text-[var(--lk-text-muted)]",
    };
  }
  if (cleanName.includes("belanja") || cleanName.includes("kebutuhan") || cleanName.includes("shopping")) {
    return {
      icon: <ShoppingBag size={size} className="text-[var(--lk-text-muted)]" />,
      bg: "bg-[var(--lk-surface-raised)]",
      colorClass: "text-[var(--lk-text-muted)]",
    };
  }
  if (cleanName.includes("bonus") || cleanName.includes("hadiah") || cleanName.includes("gift")) {
    return {
      icon: <Gift size={size} className="text-[var(--lk-income)]" />,
      bg: "bg-[var(--lk-surface-raised)]",
      colorClass: "text-[var(--lk-income)]",
    };
  }
  if (cleanName.includes("gaji") || cleanName.includes("salary") || cleanName.includes("income") || cleanName.includes("upah")) {
    return {
      icon: <Banknote size={size} className="text-[var(--lk-income)]" />,
      bg: "bg-[var(--lk-surface-raised)]",
      colorClass: "text-[var(--lk-income)]",
    };
  }
  if (cleanName.includes("bisnis") || cleanName.includes("freelance") || cleanName.includes("usaha") || cleanName.includes("proyek") || cleanName.includes("kerja")) {
    return {
      icon: <Briefcase size={size} className="text-[var(--lk-text-muted)]" />,
      bg: "bg-[var(--lk-surface-raised)]",
      colorClass: "text-[var(--lk-text-muted)]",
    };
  }
  if (cleanName.includes("jajan") || cleanName.includes("sangu") || cleanName.includes("kopi") || cleanName.includes("snack") || cleanName.includes("cafe")) {
    return {
      icon: <Coffee size={size} className="text-[var(--lk-text-muted)]" />,
      bg: "bg-[var(--lk-surface-raised)]",
      colorClass: "text-[var(--lk-text-muted)]",
    };
  }
  if (cleanName.includes("makan") || cleanName.includes("restoran") || cleanName.includes("food")) {
    return {
      icon: <Utensils size={size} className="text-[var(--lk-text-muted)]" />,
      bg: "bg-[var(--lk-surface-raised)]",
      colorClass: "text-[var(--lk-text-muted)]",
    };
  }
  if (cleanName.includes("keluarga") || cleanName.includes("family") || cleanName.includes("orang tua") || cleanName.includes("ortu")) {
    return {
      icon: <Users size={size} className="text-[var(--lk-text-muted)]" />,
      bg: "bg-[var(--lk-surface-raised)]",
      colorClass: "text-[var(--lk-text-muted)]",
    };
  }
  if (cleanName.includes("tagihan") || cleanName.includes("langganan") || cleanName.includes("admin") || cleanName.includes("pulsa") || cleanName.includes("internet") || cleanName.includes("wifi") || cleanName.includes("bill")) {
    return {
      icon: <Receipt size={size} className="text-[var(--lk-text-muted)]" />,
      bg: "bg-[var(--lk-surface-raised)]",
      colorClass: "text-[var(--lk-text-muted)]",
    };
  }
  if (cleanName.includes("nabung") || cleanName.includes("tabung") || cleanName.includes("dandar") || cleanName.includes("darurat") || cleanName.includes("saving")) {
    return {
      icon: <PiggyBank size={size} className="text-[var(--lk-income)]" />,
      bg: "bg-[var(--lk-surface-raised)]",
      colorClass: "text-[var(--lk-income)]",
    };
  }
  if (cleanName.includes("transport") || cleanName.includes("bensin") || cleanName.includes("gojek") || cleanName.includes("grab") || cleanName.includes("car") || cleanName.includes("motor")) {
    return {
      icon: <Car size={size} className="text-[var(--lk-text-muted)]" />,
      bg: "bg-[var(--lk-surface-raised)]",
      colorClass: "text-[var(--lk-text-muted)]",
    };
  }
  if (cleanName.includes("sekolah") || cleanName.includes("kuliah") || cleanName.includes("edukasi") || cleanName.includes("buku") || cleanName.includes("education")) {
    return {
      icon: <GraduationCap size={size} className="text-[var(--lk-text-muted)]" />,
      bg: "bg-[var(--lk-surface-raised)]",
      colorClass: "text-[var(--lk-text-muted)]",
    };
  }
  if (cleanName.includes("sehat") || cleanName.includes("obat") || cleanName.includes("dokter") || cleanName.includes("klinik") || cleanName.includes("health")) {
    return {
      icon: <HeartPulse size={size} className="text-[var(--lk-text-muted)]" />,
      bg: "bg-[var(--lk-surface-raised)]",
      colorClass: "text-[var(--lk-text-muted)]",
    };
  }
  if (cleanName.includes("rumah") || cleanName.includes("kos") || cleanName.includes("listrik") || cleanName.includes("air") || cleanName.includes("home")) {
    return {
      icon: <Home size={size} className="text-[var(--lk-text-muted)]" />,
      bg: "bg-[var(--lk-surface-raised)]",
      colorClass: "text-[var(--lk-text-muted)]",
    };
  }
  if (cleanName.includes("hiburan") || cleanName.includes("nonton") || cleanName.includes("netflix") || cleanName.includes("cinema") || cleanName.includes("entertainment")) {
    return {
      icon: <Tv size={size} className="text-[var(--lk-text-muted)]" />,
      bg: "bg-[var(--lk-surface-raised)]",
      colorClass: "text-[var(--lk-text-muted)]",
    };
  }
  if (cleanName.includes("game") || cleanName.includes("main") || cleanName.includes("play")) {
    return {
      icon: <Gamepad2 size={size} className="text-[var(--lk-text-muted)]" />,
      bg: "bg-[var(--lk-surface-raised)]",
      colorClass: "text-[var(--lk-text-muted)]",
    };
  }
  if (cleanName.includes("investasi") || cleanName.includes("saham") || cleanName.includes("reksa") || cleanName.includes("crypto") || cleanName.includes("investment")) {
    return {
      icon: <DollarSign size={size} className="text-[var(--lk-text-muted)]" />,
      bg: "bg-[var(--lk-surface-raised)]",
      colorClass: "text-[var(--lk-text-muted)]",
    };
  }

  if (type === "income") {
    return {
      icon: <TrendingUp size={size} className="text-[var(--lk-income)]" />,
      bg: "bg-[var(--lk-surface-raised)]",
      colorClass: "text-[var(--lk-income)]",
    };
  }
  if (type === "expense") {
    return {
      icon: <TrendingDown size={size} className="text-[var(--lk-text-muted)]" />,
      bg: "bg-[var(--lk-surface-raised)]",
      colorClass: "text-[var(--lk-text-muted)]",
    };
  }

  return {
    icon: <Tag size={size} className="text-[var(--lk-text-muted)]" />,
    bg: "bg-[var(--lk-surface-raised)]",
    colorClass: "text-[var(--lk-text-muted)]",
  };
}
