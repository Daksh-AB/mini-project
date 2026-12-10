"""Automated email notifications for task allocation, reallocation, and disturbances."""

from email.message import EmailMessage
import os
import smtplib


def send_email_with_status(to_email: str | None, subject: str, body: str) -> tuple[bool, str]:
    """Send an email via SMTP and return (success, detail)."""
    smtp_user = os.getenv("SMTP_USER", "").strip()
    smtp_password = os.getenv("SMTP_PASSWORD", "").replace(" ", "").strip()
    if not smtp_user or not smtp_password:
        return False, "SMTP_USER or SMTP_PASSWORD is not set."
    if not to_email or not to_email.strip():
        return False, "Recipient email is empty."

    smtp_host = os.getenv("SMTP_HOST", "smtp.gmail.com").strip()
    smtp_port = int(os.getenv("SMTP_PORT", "587"))

    msg = EmailMessage()
    msg["From"] = smtp_user
    msg["To"] = to_email.strip()
    msg["Subject"] = subject
    msg.set_content(body)

    try:
        with smtplib.SMTP(smtp_host, smtp_port, timeout=10) as server:
            server.starttls()
            server.login(smtp_user, smtp_password)
            server.send_message(msg)
        return True, f"Sent to {to_email.strip()}"
    except Exception as exc:
        return False, str(exc)


def send_email(to_email: str | None, subject: str, body: str) -> bool:
    """Send an email via SMTP using system credentials; no-ops if unconfigured."""
    ok, _ = send_email_with_status(to_email, subject, body)
    return ok


def notify_manager(subject: str, body: str) -> bool:
    """Send an automated notification to the configured manager email."""
    manager_email = os.getenv("MANAGER_EMAIL", "").strip() or os.getenv("SMTP_USER", "").strip()
    return send_email(manager_email, subject, body)
