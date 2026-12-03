"use client";

import Link from "next/link";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { useActionState, useState } from "react";
import { submitAccount } from "./account-actions";

const submitLogin = submitAccount.bind(null, "login");
const submitRegister = submitAccount.bind(null, "register");

export function AccountForm({ mode }: { mode: "login" | "register" }) {
  const registering = mode === "register";
  const [state, action, pending] = useActionState(registering ? submitRegister : submitLogin, {});
  const [showPassword, setShowPassword] = useState(false);
  const [values, setValues] = useState({ name: "", email: "" });

  return <>
    <div className="entry-heading">
      <h1>{registering ? "Tạo tài khoản" : "Đăng nhập"}</h1>
    </div>
    <form className="account-form" action={action}>
      {registering && <label htmlFor="account-name">Họ và tên
        <input id="account-name" name="name" autoComplete="name" placeholder="Nguyễn Minh An" maxLength={80} value={values.name} onChange={(event) => setValues({ ...values, name: event.target.value })} required />
      </label>}
      <label htmlFor="account-email">Email
        <input id="account-email" name="email" type="email" autoComplete="username" placeholder="ban@example.com" maxLength={254} value={values.email} onChange={(event) => setValues({ ...values, email: event.target.value })} required />
      </label>
      <div className="password-field">
        <label htmlFor="account-password">Mật khẩu</label>
        <div className="password-input">
          <input id="account-password" name="password" type={showPassword ? "text" : "password"}
            autoComplete={registering ? "new-password" : "current-password"} minLength={registering ? 8 : undefined}
            maxLength={128} placeholder={registering ? "Ít nhất 8 ký tự" : "Nhập mật khẩu"} required />
          <button type="button" className="icon-button" aria-controls="account-password" aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"} onClick={() => setShowPassword((value) => !value)}>
            {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        </div>
      </div>
      {state.error && <p className="entry-error" role="alert">{state.error}</p>}
      <button className="primary-button entry-submit" type="submit" disabled={pending}>
        {pending ? "Đang xử lý…" : registering ? "Tạo tài khoản" : "Đăng nhập"}<ArrowRight size={17} />
      </button>
    </form>
    <p className="entry-switch">{registering ? "Đã có tài khoản?" : "Chưa có tài khoản?"}{" "}
      <Link href={registering ? "/login" : "/register"}>{registering ? "Đăng nhập" : "Tạo tài khoản"}</Link>
    </p>
    <p className="entry-switch"><Link href="/about">Giới thiệu</Link> · <Link href="/privacy">Quyền riêng tư</Link></p>
  </>;
}
