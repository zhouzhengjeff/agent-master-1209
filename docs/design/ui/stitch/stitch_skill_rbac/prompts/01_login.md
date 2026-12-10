# 01 — 登录页(认证固化)

> PRD 锚点:§5.1 认证、§5.10 错误语义、验收标准 1
> Mode: Generate from Text · Device: Desktop

---

Enterprise SaaS sign-in page for an agent management platform, establishing trust and clarity for a multi-role workforce.

**PLATFORM:** Web, desktop-first, split-screen composition

**PAGE STRUCTURE:**
1. **Brand panel (left, full-height):** Platform logo wordmark at top; large headline naming the product and a one-line positioning statement ("enterprise agent management, secured by role-based access"); three feature callout rows with icon-label pairings covering role-based access control, a fine-grained permission catalog shared by frontend and backend, and menu/button filtering per role. Footer line with copyright.
2. **Sign-in panel (right):** Vertically centered clean form card with generous padding:
   - Card title "登录" with subtle subtext prompting account + captcha.
   - Labeled text input for 用户名; labeled password input with show/hide toggle.
   - Captcha row: labeled text input paired with an inline captcha image thumbnail and a "看不清?换一张" ghost text link beside it.
   - Inline error banner state shown beneath the captcha row demonstrating a validation-failure message ("验证码错误,请重新输入") with a warning treatment.
   - Full-width primary call-to-action button "登 录" with hover micro-interaction.
   - Helper section below the card: a compact demo-accounts reference list showing three role accounts (管理员 admin / 运营人员 operator / 只读访客 viewer) as monospace rows, framed as a subtle info block for prototype review.
3. **Interaction notes:** Inputs validate on blur with inline error text; captcha thumbnail click refreshes; submit shows loading spinner state on the primary button.

**DESIGN INTENT:** Sophisticated, polished, trustworthy; generous whitespace, clean lines, whisper-soft elevation on the form card; corporate and uncluttered.
