import "./style.css";
import * as api from "./api";
import type { User, SpecializationItem } from "./api";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const authView = $("auth-view");
const profileView = $("profile-view");
const authForm = $<HTMLFormElement>("auth-form");
const usernameEl = $<HTMLInputElement>("username");
const passwordEl = $<HTMLInputElement>("password");
const authError = $("auth-error");

const profileCard = $("profile-card");
const editForm = $<HTMLFormElement>("edit-form");
const msgEl = $("profile-msg");

const fFirstName = $<HTMLInputElement>("f-first-name");
const fSpecialization = $<HTMLSelectElement>("f-specialization");
const fBio = $<HTMLTextAreaElement>("f-bio");
const fFee = $<HTMLInputElement>("f-fee");

let currentUser: User | null = null;
let specializations: SpecializationItem[] = [];

function showAuth(message = "") {
  currentUser = null;
  profileView.hidden = true;
  authView.hidden = false;
  authError.textContent = message;
  passwordEl.value = "";
}

function renderProfile(user: User) {
  currentUser = user;
  const p = user.profile;
  $("p-username").textContent = user.username;
  $("p-first-name").textContent = p.first_name || "не указано";
  $("p-specialization").textContent = p.specialization_display || "не указано";
  $("p-bio").textContent = p.bio || "не указано";
  $("p-fee").textContent = p.fee ? `${p.fee}` : "не указано";
}

function fillForm(user: User) {
  const p = user.profile;
  fFirstName.value = p.first_name ?? "";
  fSpecialization.value = p.specialization ?? "other";
  fBio.value = p.bio ?? "";
  fFee.value = p.fee ?? "";
}

function showEdit(edit: boolean) {
  editForm.hidden = !edit;
  profileCard.hidden = edit;
  msgEl.textContent = "";
}

async function loadSpecializations() {
  if (specializations.length) return;
  specializations = await api.getSpecializations();
  fSpecialization.innerHTML = "";
  for (const s of specializations) {
    const opt = document.createElement("option");
    opt.value = s.value;
    opt.textContent = s.label;
    fSpecialization.append(opt);
  }
}

/** Открывает экран профиля. Если user не передан, загружает его с сервера. */
async function enterApp(user?: User) {
  try {
    const u = user ?? (await api.getProfile());
    await loadSpecializations();
    renderProfile(u);
    fillForm(u);
    authView.hidden = true;
    profileView.hidden = false;
    showEdit(false);
  } catch (err) {
    showAuth((err as Error).message);
  }
}

// ---------- события ----------
authForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  authError.textContent = "";
  try {
    const user = await api.login(usernameEl.value.trim(), passwordEl.value);
    await enterApp(user);
  } catch (err) {
    authError.textContent = (err as Error).message;
  }
});

$("register-btn").addEventListener("click", async () => {
  authError.textContent = "";
  if (!authForm.reportValidity()) return;
  try {
    const user = await api.register(usernameEl.value.trim(), passwordEl.value);
    await enterApp(user);
  } catch (err) {
    authError.textContent = (err as Error).message;
  }
});

$("logout-btn").addEventListener("click", async () => {
  await api.logout();
  showAuth();
});

$("edit-btn").addEventListener("click", () => {
  if (currentUser) fillForm(currentUser);
  showEdit(true);
});

$("cancel-btn").addEventListener("click", () => showEdit(false));

editForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  msgEl.textContent = "";

  const changes: Parameters<typeof api.updateProfile>[0] = {
    first_name: fFirstName.value.trim(),
    specialization: fSpecialization.value as api.Specialization,
    bio: fBio.value.trim(),
  };
  if (fFee.value !== "") changes.fee = fFee.value; // decimal отправляем строкой

  try {
    const updated = await api.updateProfile(changes);
    renderProfile(updated);
    showEdit(false);
    msgEl.textContent = "Профиль сохранён";
  } catch (err) {
    msgEl.textContent = (err as Error).message;
  }
});

// Автовход: если refresh-cookie ещё действует, сразу открываем профиль
api.refreshAccess().then((ok) => {
  if (ok) void enterApp();
});