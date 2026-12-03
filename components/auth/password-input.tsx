"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

type PasswordInputProps = {
  id?: string;
  name?: string;
  autoComplete?: string;
  placeholder?: string;
  minLength?: number;
};

export default function PasswordInput({
  id = "password",
  name = "password",
  autoComplete = "current-password",
  placeholder = "••••••••••••",
  minLength,
}: PasswordInputProps) {
  const [show, setShow] = useState(false);

  return (
    <div className="relative">
      <input
        aria-label="Kata sandi"
        type={show ? "text" : "password"}
        name={name}
        autoComplete={autoComplete}
        id={id}
        placeholder={placeholder}
        minLength={minLength}
        className="input-base h-11 rounded-xl pr-11 text-sm placeholder:[font:inherit]"
        required
      />
      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        aria-label={show ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
        className="absolute right-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--lk-text-faint)] transition-colors hover:bg-[var(--lk-surface-hover)] hover:text-[var(--lk-text)]"
      >
        {show ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  );
}
