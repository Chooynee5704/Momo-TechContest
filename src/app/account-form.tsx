"use client";

import Link from "next/link";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { useActionState, useState } from "react";
import { useI18n } from "@/lib/i18n/client";
import { submitAccount } from "./account-actions";

const submitLogin = submitAccount.bind(null, "login");
const submitRegister = submitAccount.bind(null, "register");

export function AccountForm({ mode }: { mode: "login" | "register" }) {
  const { t } = useI18n();
  const registering = mode === "register";
  const [state, action, pending] = useActionState(registering ? submitRegister : submitLogin, {});
  const [showPassword, setShowPassword] = useState(false);
  const [values, setValues] = useState({ name: "", email: "" });

  return <>
    <div className="entry-heading">
      <h1>{registering ? t.common.createAccount : t.common.logIn}</h1>
    </div>
    <form className="account-form" action={action}>
      {registering && <label htmlFor="account-name">{t.account.fullName}
        <input id="account-name" name="name" autoComplete="name" placeholder={t.account.namePlaceholder} maxLength={80} value={values.name} onChange={(event) => setValues({ ...values, name: event.target.value })} required />
      </label>}
      <label htmlFor="account-email">{t.account.email}
        <input id="account-email" name="email" type="email" autoComplete="username" placeholder={t.account.emailPlaceholder} maxLength={254} value={values.email} onChange={(event) => setValues({ ...values, email: event.target.value })} required />
      </label>
      <div className="password-field">
        <label htmlFor="account-password">{t.account.password}</label>
        <div className="password-input">
          <input id="account-password" name="password" type={showPassword ? "text" : "password"}
            autoComplete={registering ? "new-password" : "current-password"} minLength={registering ? 8 : undefined}
            maxLength={128} placeholder={registering ? t.account.newPasswordPlaceholder : t.account.passwordPlaceholder} required />
          <button type="button" className="icon-button" aria-controls="account-password" aria-label={showPassword ? t.account.hidePassword : t.account.showPassword} onClick={() => setShowPassword((value) => !value)}>
            {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        </div>
      </div>
      {state.error && <p className="entry-error" role="alert">{state.error}</p>}
      <button className="primary-button entry-submit" type="submit" disabled={pending}>
        {pending ? t.account.processing : registering ? t.common.createAccount : t.common.logIn}<ArrowRight size={17} />
      </button>
    </form>
    <p className="entry-switch">{registering ? t.account.haveAccount : t.account.noAccount}{" "}
      <Link href={registering ? "/login" : "/register"}>{registering ? t.common.logIn : t.common.createAccount}</Link>
    </p>
    <p className="entry-switch"><Link href="/about">{t.account.about}</Link> · <Link href="/privacy">{t.account.privacy}</Link></p>
  </>;
}
