import {
  auth, db, createUserWithEmailAndPassword,
  signInWithEmailAndPassword, updateProfile, doc, setDoc, serverTimestamp
} from "./firebase.js";
import { $, showToast, requireConfig } from "./common.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function showAuthError(message, focusEl) {
  const box = $("#auth-error");
  if (box) {
    box.textContent = message;
    box.hidden = false;
  }
  showToast(message, "error");
  focusEl?.focus();
}

function clearAuthError() {
  const box = $("#auth-error");
  if (box) {
    box.textContent = "";
    box.hidden = true;
  }
}

const loginForm = $("#login-form");
if (loginForm) {
  loginForm.addEventListener("submit", async event => {
    event.preventDefault();
    clearAuthError();
    if (!requireConfig()) return;
    const emailEl = $("#email");
    const passwordEl = $("#password");
    const email = emailEl.value.trim();
    const password = passwordEl.value;
    if (!EMAIL_RE.test(email)) return showAuthError("Vui lòng nhập địa chỉ email hợp lệ.", emailEl);
    if (!password) return showAuthError("Vui lòng nhập mật khẩu.", passwordEl);

    const button = $("button[type=submit]", loginForm);
    button.disabled = true;
    button.textContent = "Đang đăng nhập...";
    try {
      await signInWithEmailAndPassword(auth, email, password);
      location.href = "dashboard.html";
    } catch (error) {
      showAuthError(authError(error.code));
    } finally {
      button.disabled = false;
      button.textContent = "Đăng nhập";
    }
  });
}

const registerForm = $("#register-form");
if (registerForm) {
  registerForm.addEventListener("submit", async event => {
    event.preventDefault();
    clearAuthError();
    if (!requireConfig()) return;
    const nameEl = $("#fullName");
    const emailEl = $("#email");
    const passwordEl = $("#password");
    const confirmEl = $("#confirmPassword");
    const name = nameEl.value.trim();
    const email = emailEl.value.trim();
    const password = passwordEl.value;
    const confirm = confirmEl.value;

    if (name.length < 2) return showAuthError("Họ tên cần có ít nhất 2 ký tự.", nameEl);
    if (!EMAIL_RE.test(email)) return showAuthError("Định dạng email không hợp lệ.", emailEl);
    if (password.length < 6) return showAuthError("Mật khẩu cần có ít nhất 6 ký tự.", passwordEl);
    if (password !== confirm) return showAuthError("Mật khẩu xác nhận không khớp.", confirmEl);

    const button = $("button[type=submit]", registerForm);
    button.disabled = true;
    button.textContent = "Đang tạo tài khoản...";
    try {
      const credential = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(credential.user, { displayName: name });
      await setDoc(doc(db, "users", credential.user.uid), {
        uid: credential.user.uid,
        fullName: name,
        email,
        createdAt: serverTimestamp()
      });
      location.href = "dashboard.html";
    } catch (error) {
      showAuthError(authError(error.code));
    } finally {
      button.disabled = false;
      button.textContent = "Tạo tài khoản";
    }
  });
}

function authError(code) {
  const messages = {
    "auth/invalid-email": "Email không hợp lệ.",
    "auth/user-not-found": "Không tìm thấy tài khoản với email này.",
    "auth/wrong-password": "Mật khẩu không chính xác.",
    "auth/invalid-credential": "Email hoặc mật khẩu không chính xác.",
    "auth/email-already-in-use": "Email này đã được đăng ký.",
    "auth/weak-password": "Mật khẩu quá yếu (tối thiểu 6 ký tự).",
    "auth/too-many-requests": "Bạn thử quá nhiều lần. Hãy chờ vài phút rồi thử lại."
  };
  return messages[code] || "Có lỗi xảy ra. Vui lòng kiểm tra cấu hình và kết nối Firebase.";
}
