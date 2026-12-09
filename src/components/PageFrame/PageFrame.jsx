import React from "react";
import s from "./PageFrame.module.scss";

export default function PageFrame({ title, description, icon: Icon, action, focused = false, children }) {
  return <div className={s.page}>
    <header className={s.hero}>
      <div className={s.heroInner}>
        <span className={s.heroIcon}><Icon aria-hidden="true" /></span>
        <div className={s.heroText}>
          <h1>{title}</h1>
          {description && <p>{description}</p>}
        </div>
        {action && <div className={s.heroAction}>{action}</div>}
      </div>
    </header>
    {focused ? <div className={s.focusedBody}><div className={s.card}>{children}</div></div>
      : <div className={s.body}>{children}</div>}
  </div>;
}
