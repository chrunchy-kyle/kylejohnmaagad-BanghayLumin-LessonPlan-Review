
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { api } from './api.js';

const emptyPlan = {
  week_start: '',
  subject: '',
  description: '',
  file: null,
};

const emptyTeacher = {
  name: '',
  email: '',
  password: '',
};

function getRows(response, possibleKeys = []) {
  if (Array.isArray(response)) {
    return response;
  }

  if (!response || typeof response !== 'object') {
    return [];
  }

  for (const key of possibleKeys) {
    if (Array.isArray(response[key])) {
      return response[key];
    }
  }

  if (response.data && Array.isArray(response.data)) {
    return response.data;
  }

  return [];
}



function getFileUrl(filePath) {
  if (!filePath) return '';

  const cleanPath = String(filePath)
    .replace(/\\/g, '/')
    .trim();

  // Keep full URLs unchanged.
  if (/^https?:\/\//i.test(cleanPath)) {
    return cleanPath;
  }

  const relativePath = cleanPath
    .replace(/^\/+/, '')
    .replace(/^it304-3b-maagad-kyle-john\//, '');

  const hostname = window.location.hostname;
  const port = window.location.port;

  const isLocal =
    hostname === 'localhost' ||
    hostname === '127.0.0.1';

  const isVite = port === '5173';

  // Localhost and Ethernet using Vite.
  if (isLocal || isVite) {
    const baseUrl =
      `${window.location.protocol}//${hostname}/it304-3b-maagad-kyle-john/`;

    return new URL(relativePath, baseUrl).href;
  }

  // Staging.
  return new URL(
    relativePath,
    window.location.origin + '/'
  ).href;
}


// Convert a date into ISO week format: YYYY-Www
function toISOWeek(dateValue) {
  if (!dateValue) return '';

  const date = new Date(`${dateValue}T12:00:00`);

  const utcDate = new Date(Date.UTC(
    date.getFullYear(),
    date.getMonth(),
    date.getDate()
  ));

  const day = utcDate.getUTCDay() || 7;

  utcDate.setUTCDate(utcDate.getUTCDate() + 4 - day);

  const yearStart = new Date(Date.UTC(
    utcDate.getUTCFullYear(),
    0,
    1
  ));

  const week = Math.ceil(
    (((utcDate - yearStart) / 86400000) + 1) / 7
  );

  return `${utcDate.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

// Convert YYYY-Www into a date input value (Monday)
function weekToDate(weekValue) {
  if (!weekValue) return '';

  const match = /^(\d{4})-W(\d{2})$/.exec(weekValue);

  if (!match) return '';

  const year = Number(match[1]);
  const week = Number(match[2]);

  const jan4 = new Date(Date.UTC(year, 0, 4));
  const day = jan4.getUTCDay() || 7;

  jan4.setUTCDate(
    jan4.getUTCDate() - day + 1 + (week - 1) * 7
  );

  return [
    jan4.getUTCFullYear(),
    String(jan4.getUTCMonth() + 1).padStart(2, '0'),
    String(jan4.getUTCDate()).padStart(2, '0'),
  ].join('-');
}

function dateLabel(value) {
  if (!value) return '—';

  const weekDate = weekToDate(value);

  if (weekDate) {
    return `Week of ${new Date(`${weekDate}T12:00:00`).toLocaleDateString()}`;
  }

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString();
}

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const [active, setActive] = useState('overview');

  const [teachers, setTeachers] = useState([]);
  const [plans, setPlans] = useState([]);
  const [notes, setNotes] = useState([]);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [login, setLogin] = useState({
    email: '',
    password: '',
  });

  const [planForm, setPlanForm] = useState(emptyPlan);
  const [teacherForm, setTeacherForm] = useState(emptyTeacher);

  const [noteForm, setNoteForm] = useState({
    lesson_plan_id: '',
    note: '',
  });

  const [editingPlan, setEditingPlan] = useState(null);
  const [editingTeacher, setEditingTeacher] = useState(null);

  const [busy, setBusy] = useState(false);

  // PROFILE STATES
  const [profile, setProfile] = useState({
    name: '',
    email: '',
    role: '',
    profile_image: null,
  });

  const [profileImageFile, setProfileImageFile] = useState(null);
  const [profilePreview, setProfilePreview] = useState('');

  const [systemAvatar, setSystemAvatar] = useState(null);
  const [systemAvatarFile, setSystemAvatarFile] = useState(null);
  const [systemAvatarPreview, setSystemAvatarPreview] = useState('');

  const isPrincipal =
    String(user?.role || '').toLowerCase() === 'principal';

  const flash = useCallback((text, isError = false) => {
    setMessage(isError ? '' : text);
    setError(isError ? text : '');

    window.setTimeout(() => {
      setMessage('');
      setError('');
    }, 4500);
  }, []);

  // PROFILE IMAGE PREVIEW
  useEffect(() => {
    if (!profileImageFile) {
      setProfilePreview('');
      return;
    }

    const previewUrl = URL.createObjectURL(profileImageFile);
    setProfilePreview(previewUrl);

    return () => URL.revokeObjectURL(previewUrl);
  }, [profileImageFile]);

  // SYSTEM AVATAR PREVIEW
  useEffect(() => {
    if (!systemAvatarFile) {
      setSystemAvatarPreview('');
      return;
    }

    const previewUrl = URL.createObjectURL(systemAvatarFile);
    setSystemAvatarPreview(previewUrl);

    return () => URL.revokeObjectURL(previewUrl);
  }, [systemAvatarFile]);

  // LOAD SYSTEM DATA
  const loadData = useCallback(async () => {
    if (!user) return;

    const role = String(user.role || '').toLowerCase();

    try {
      const planData = await api.get('lesson_plans.php');

      setPlans(
        getRows(planData, [
          'lesson_plans',
          'plans',
          'data',
        ])
      );
    } catch (err) {
      flash(`Lesson plans: ${err.message}`, true);
    }

    if (role === 'principal') {
      try {
        const teacherData = await api.get('teachers.php');

        setTeachers(
          getRows(teacherData, ['teachers', 'data'])
        );
      } catch (err) {
        flash(`Teachers: ${err.message}`, true);
      }
    } else {
      setTeachers([]);
    }

    try {
      const noteData = await api.get('review_notes.php');

      setNotes(
        getRows(noteData, [
          'review_notes',
          'notes',
          'data',
        ])
      );
    } catch (err) {
      flash(`Review notes: ${err.message}`, true);
    }
  }, [user, flash]);

  // LOAD PROFILE AND SYSTEM AVATAR
  const loadProfile = useCallback(async () => {
    try {
      const result = await api.get('profile.php');

      const currentProfile =
        result.user || result.data?.user;

      if (currentProfile) {
        setProfile(currentProfile);
        setUser(currentProfile);
      }

      setSystemAvatar(
        result.system_avatar ||
        result.data?.system_avatar ||
        null
      );
    } catch (err) {
      flash(`Profile: ${err.message}`, true);
    }
  }, [flash]);

  // CHECK EXISTING LOGIN SESSION
  useEffect(() => {
    async function checkSession() {
      try {
        const result = await api.get('auth.php');

        setUser(
          result.user ||
          result.data?.user ||
          null
        );
      } catch {
        setUser(null);
      } finally {
        setLoading(false);
      }
    }

    checkSession();
  }, []);

  // LOAD DATA WHEN USER CHANGES
  useEffect(() => {
    if (user) {
      loadData();
    }
  }, [user, loadData]);

  // LOAD PROFILE WHEN USER LOGS IN
  useEffect(() => {
    if (user?.id) {
      loadProfile();
    }
  }, [user?.id, loadProfile]);

  // LOGIN
  async function handleLogin(event) {
    event.preventDefault();
    setBusy(true);

    try {
      const result = await api.post('auth.php', {
        action: 'login',
        ...login,
      });

      const loggedInUser =
        result.user || result.data?.user;

      if (!loggedInUser) {
        throw new Error(
          result.message || 'Login response did not include a user.'
        );
      }

      setUser(loggedInUser);
      setProfile(loggedInUser);
      setActive('overview');
      flash('Login successful.');
    } catch (err) {
      flash(err.message, true);
    } finally {
      setBusy(false);
    }
  }

  // LOGOUT
  async function handleLogout() {
    try {
      await api.post('auth.php', {
        action: 'logout',
      });

      setUser(null);
      setProfile({
        name: '',
        email: '',
        role: '',
        profile_image: null,
      });

      setProfileImageFile(null);
      setSystemAvatarFile(null);

      setTeachers([]);
      setPlans([]);
      setNotes([]);
      setActive('overview');

      setPlanForm(emptyPlan);
      setTeacherForm(emptyTeacher);

      setNoteForm({
        lesson_plan_id: '',
        note: '',
      });

      setEditingPlan(null);
      setEditingTeacher(null);

      flash('You have logged out.');
    } catch (err) {
      flash(err.message, true);
    }
  }

  // UPDATE PERSONAL PROFILE
  async function saveProfile(event) {
    event.preventDefault();

    if (!profile.name.trim()) {
      flash('Please enter your name.', true);
      return;
    }

    setBusy(true);

    const body = new FormData();

    body.append('action', 'update_profile');
    body.append('name', profile.name.trim());

    if (profileImageFile) {
      body.append('profile_image', profileImageFile);
    }

    try {
      const result = await api.post('profile.php', body);

      const updatedUser =
        result.user || result.data?.user;

      if (!updatedUser) {
        throw new Error(
          result.message || 'Profile update response was incomplete.'
        );
      }

      setUser(updatedUser);
      setProfile(updatedUser);
      setProfileImageFile(null);

      flash('Profile updated successfully.');
    } catch (err) {
      flash(err.message, true);
    } finally {
      setBusy(false);
    }
  }

  // UPDATE SYSTEM AVATAR - PRINCIPAL ONLY
  async function saveSystemAvatar(event) {
    event.preventDefault();

    if (!isPrincipal) {
      flash('Only the Principal can change the system avatar.', true);
      return;
    }

    if (!systemAvatarFile) {
      flash('Please select a system avatar image.', true);
      return;
    }

    setBusy(true);

    const body = new FormData();

    body.append('action', 'update_system_avatar');
    body.append('system_avatar', systemAvatarFile);

    try {
      const result = await api.post('profile.php', body);

      setSystemAvatar(
        result.system_avatar ||
        result.data?.system_avatar ||
        null
      );

      setSystemAvatarFile(null);

      flash('BanghayLumina system avatar updated.');
    } catch (err) {
      flash(err.message, true);
    } finally {
      setBusy(false);
    }
  }

  // ADD OR UPDATE TEACHER
  async function saveTeacher(event) {
    event.preventDefault();

    if (!isPrincipal) {
      flash('Only the Principal can manage teacher accounts.', true);
      return;
    }

    setBusy(true);

    try {
      if (editingTeacher) {
        await api.put(
          `teachers.php?id=${editingTeacher}`,
          teacherForm
        );

        flash('Teacher updated.');
      } else {
        await api.post('teachers.php', teacherForm);
        flash('Teacher added.');
      }

      setTeacherForm(emptyTeacher);
      setEditingTeacher(null);

      await loadData();
    } catch (err) {
      flash(err.message, true);
    } finally {
      setBusy(false);
    }
  }

  // DELETE TEACHER
  async function deleteTeacher(id) {
    if (!isPrincipal) return;

    if (!window.confirm('Delete this teacher?')) return;

    try {
      await api.del(`teachers.php?id=${id}`);
      flash('Teacher deleted.');
      await loadData();
    } catch (err) {
      flash(err.message, true);
    }
  }

  // ADD OR UPDATE LESSON PLAN
  async function savePlan(event) {
    event.preventDefault();

    if (isPrincipal) {
      flash('Only Teachers can submit lesson plans.', true);
      return;
    }

    if (!planForm.week_start) {
      flash('Please select a week.', true);
      return;
    }

    if (!planForm.subject.trim()) {
      flash('Please enter a subject.', true);
      return;
    }

    setBusy(true);

    const body = new FormData();

    body.append('week', toISOWeek(planForm.week_start));
    body.append('subject', planForm.subject.trim());
    body.append('description', planForm.description);

    if (planForm.file) {
      body.append('file', planForm.file);
    }

    try {
      if (editingPlan) {
        body.append('_method', 'PUT');

        await api.post(
          `lesson_plans.php?id=${editingPlan}`,
          body
        );

        flash('Lesson plan updated.');
      } else {
        await api.post('lesson_plans.php', body);
        flash('Lesson plan submitted.');
      }

      setPlanForm(emptyPlan);
      setEditingPlan(null);

      await loadData();
    } catch (err) {
      flash(err.message, true);
    } finally {
      setBusy(false);
    }
  }

  // DELETE LESSON PLAN - PRINCIPAL AND TEACHER
  async function deletePlan(id) {
    if (!window.confirm(
      'Are you sure you want to permanently delete this lesson plan and its uploaded file?'
    )) {
      return;
    }

    setBusy(true);

    try {
      await api.del(`lesson_plans.php?id=${id}`);

      flash('Lesson plan deleted successfully.');

      await loadData();
    } catch (err) {
      flash(err.message, true);
    } finally {
      setBusy(false);
    }
  }

  // APPROVE OR RETURN LESSON PLAN
  async function updatePlanStatus(id, status) {
    if (!isPrincipal) {
      flash('Only the Principal can review lesson plans.', true);
      return;
    }

    try {
      const action =
        status === 'approved' ? 'approve' : 'return';

      await api.put(
        `lesson_plans.php?id=${id}&action=${action}`,
        {}
      );

      flash(
        action === 'approve'
          ? 'Lesson plan approved successfully.'
          : 'Lesson plan returned successfully.'
      );

      await loadData();
    } catch (err) {
      flash(err.message, true);
    }
  }

  // ADD REVIEW NOTE
  async function saveNote(event) {
    event.preventDefault();

    if (!isPrincipal) {
      flash('Only the Principal can add review notes.', true);
      return;
    }

    if (!noteForm.lesson_plan_id || !noteForm.note.trim()) {
      flash('Please select a lesson plan and enter feedback.', true);
      return;
    }

    setBusy(true);

    try {
      await api.post('review_notes.php', {
        lesson_plan_id: Number(noteForm.lesson_plan_id),
        note: noteForm.note.trim(),
      });

      setNoteForm({
        lesson_plan_id: '',
        note: '',
      });

      flash('Review note saved.');
      await loadData();
    } catch (err) {
      flash(err.message, true);
    } finally {
      setBusy(false);
    }
  }

  // DELETE REVIEW NOTE
  async function deleteNote(id) {
    if (!isPrincipal) return;

    if (!window.confirm('Delete this review note?')) return;

    try {
      await api.del(`review_notes.php?id=${id}`);
      flash('Review note deleted.');
      await loadData();
    } catch (err) {
      flash(err.message, true);
    }
  }

  // SEARCH AND FILTER
  const visiblePlans = useMemo(() => {
    return plans.filter((plan) => {
      const haystack = `
        ${plan.subject || ''}
        ${plan.teacher_name || ''}
        ${plan.status || ''}
      `.toLowerCase();

      const matchesSearch =
        haystack.includes(search.toLowerCase());

      const matchesStatus =
        statusFilter === 'all' ||
        plan.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [plans, search, statusFilter]);

  const stats = [
    ...(isPrincipal
      ? [['Teachers', teachers.length]]
      : []),
    ['Lesson plans', plans.length],
    [
      'Pending review',
      plans.filter(
        (p) => (p.status || 'submitted') === 'submitted'
      ).length,
    ],
    ['Review notes', notes.length],
  ];

  // LOADING SCREEN
  if (loading) {
    return (
      <main className="center-screen">
        <div className="loader"></div>
        Loading BanghayLumina...
      </main>
    );
  }

  // LOGIN SCREEN
  if (!user) {
    return (
      <main className="login-shell">
        <section className="login-card">

          {/* CENTERED BRANDING */}
          <div className="login-brand">
            {systemAvatar ? (
              <img
                className="login-brand-image"
                src={getFileUrl(systemAvatar)}
                alt="BanghayLumina"
              />
            ) : (
              <div className="brand-mark login-default-logo">
                BL
              </div>
            )}

            <p className="eyebrow">
              LESSON PLAN REVIEW SYSTEM
            </p>

            <h1>BanghayLumina</h1>

            <p className="muted">
              Sign in to manage weekly lesson plans and reviews.
            </p>
          </div>

          {/* LOGIN FORM */}
          <form onSubmit={handleLogin} className="stack-form">
            <label>
              Email

              <input
                type="email"
                required
                value={login.email}
                onChange={(e) =>
                  setLogin({ ...login, email: e.target.value })
                }
                placeholder="you@example.com"
              />
            </label>

            <label>
              Password

              <input
                type="password"
                required
                value={login.password}
                onChange={(e) =>
                  setLogin({ ...login, password: e.target.value })
                }
                placeholder="Enter your password"
              />
            </label>

            <button
              type="submit"
              className="primary full"
              disabled={busy}
            >
              {busy ? 'Signing in...' : 'Sign in'}
            </button>
          </form>

          {/* DEMO ACCOUNTS */}
          <div className="demo-accounts">
            <div className="demo-header">
              <h3>Demo Accounts</h3>
              <p>
                Select a role to automatically fill in the login credentials.
              </p>
            </div>

            {[
              {
                role: 'Principal',
                description: 'Administrator access',
                email: 'rodrigo@banghaylumina.test',
                password: 'Lando@123',
              },
              {
                role: 'Teacher',
                description: 'Teacher account',
                email: 'junrey@banghaylumina.test',
                password: 'Junrey@123',
              },
              {
                role: 'Teacher',
                description: 'Teacher account',
                email: 'marites@banghaylumina.test',
                password: 'Marites@123',
              },
            ].map((account) => (
              <div className="demo-account" key={account.email}>
                <div className="demo-account-info">
                  <strong>{account.role}</strong>
                  <span>{account.description}</span>
                </div>

                <button
                  type="button"
                  className="demo-fill-button"
                  onClick={() =>
                    setLogin({
                      email: account.email,
                      password: account.password,
                    })
                  }
                >
                  Fill In
                </button>
              </div>
            ))}
          </div>

          {/* ERROR MESSAGE */}
          {error && <p className="alert error">{error}</p>}

        </section>
      </main>
    );
  }

  // MAIN APPLICATION
  return (
    <div className="app-shell">

      {location.hostname.includes('-dev.') && (
        <div className="staging-banner">
          STAGING ENVIRONMENT · DEV BRANCH
        </div>
      )}

      {/* SIDEBAR */}
      <aside className="sidebar">
        <div className="side-brand">
          {systemAvatar ? (
            <img
              className="brand-mark small-mark"
              src={getFileUrl(systemAvatar)}
              alt="BanghayLumina"
            />
          ) : (
            <span className="brand-mark small-mark">BL</span>
          )}

          <div>
            <b>BanghayLumina</b>
            <small>Lesson Plan Review</small>
          </div>
        </div>

        <nav>
          {[
            ['overview', 'Overview'],
            ['plans', 'Lesson Plans'],
            ...(isPrincipal
              ? [
                  ['teachers', 'Teachers'],
                  ['reviews', 'Review Notes'],
                ]
              : []),
            ['profile', 'My Profile'],
          ].map(([id, label]) => (
            <button
              type="button"
              key={id}
              className={`nav-link ${active === id ? 'selected' : ''}`}
              onClick={() => setActive(id)}
            >
              {label}
            </button>
          ))}
        </nav>

        <div className="side-user">
          <div className="avatar">
            {user.profile_image ? (
              <img
                src={getFileUrl(user.profile_image)}
                alt="Profile"
              />
            ) : (
              (user.name || user.email || 'U')
                .slice(0, 1)
                .toUpperCase()
            )}
          </div>

          <div className="user-copy">
            <b>{user.name || user.email}</b>
            <small>{user.role || 'User'}</small>
          </div>

          <button
            type="button"
            className="icon-button"
            title="Log out"
            onClick={handleLogout}
          >
            ↪
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="main-area">
        <header className="topbar">
          <div>
            <p className="eyebrow">STA. LUMINA HIGH SCHOOL</p>

            <h1>
              {active === 'overview'
                ? 'Dashboard'
                : active === 'plans'
                ? 'Lesson Plans'
                : active === 'teachers'
                ? 'Teachers'
                : active === 'reviews'
                ? 'Review Notes'
                : 'My Profile'}
            </h1>
          </div>

          <span className="role-pill">{user.role}</span>
        </header>

        {(message || error) && (
          <div className={`alert ${error ? 'error' : 'success'}`}>
            {error || message}
          </div>
        )}

        {/* MY PROFILE */}
        {active === 'profile' && (
          <div className="content-grid">

            {/* PERSONAL PROFILE */}
            <section className="panel">
              <div className="panel-heading">
                <div>
                  <h2>Edit My Profile</h2>
                  <p className="muted">
                    Update your name and personal profile picture.
                  </p>
                </div>
              </div>

              <form className="stack-form" onSubmit={saveProfile}>
                <div className="profile-preview">
                  {profilePreview ? (
                    <img
                      src={profilePreview}
                      alt="New profile preview"
                    />
                  ) : profile.profile_image ? (
                    <img
                      src={getFileUrl(profile.profile_image)}
                      alt="Profile"
                    />
                  ) : (
                    <span>
                      {(profile.name || user.name || 'U')
                        .slice(0, 1)
                        .toUpperCase()}
                    </span>
                  )}
                </div>

                <label>
                  Full name

                  <input
                    type="text"
                    required
                    maxLength="150"
                    value={profile.name || ''}
                    onChange={(e) =>
                      setProfile({
                        ...profile,
                        name: e.target.value,
                      })
                    }
                  />
                </label>

                <label>
                  Email

                  <input
                    type="email"
                    value={profile.email || ''}
                    disabled
                  />

                  <small className="muted">
                    Your email address cannot be changed here.
                  </small>
                </label>

                <label>
                  Role

                  <input
                    type="text"
                    value={profile.role || user.role || ''}
                    disabled
                  />
                </label>

                <label>
                  Profile picture

                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) =>
                      setProfileImageFile(e.target.files?.[0] || null)
                    }
                  />

                  <small className="muted">
                    JPG, PNG, or WEBP. Maximum size: 5 MB.
                  </small>
                </label>

                <div className="button-row">
                  <button
                    type="submit"
                    className="primary"
                    disabled={busy}
                  >
                    {busy ? 'Saving...' : 'Save Changes'}
                  </button>

                  <button
                    type="button"
                    className="secondary"
                    onClick={() => {
                      setProfile(user);
                      setProfileImageFile(null);
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </section>

            {/* PRINCIPAL-ONLY SYSTEM AVATAR */}
            {isPrincipal && (
              <section className="panel">
                <div className="panel-heading">
                  <div>
                    <h2>BanghayLumina System Avatar</h2>

                    <p className="muted">
                      This image represents the BanghayLumina system.
                      Only the Principal can change it.
                    </p>
                  </div>
                </div>

                <div className="profile-preview">
                  {systemAvatarPreview ? (
                    <img
                      src={systemAvatarPreview}
                      alt="New system avatar preview"
                    />
                  ) : systemAvatar ? (
                    <img
                      src={getFileUrl(systemAvatar)}
                      alt="BanghayLumina system avatar"
                    />
                  ) : (
                    <span>BL</span>
                  )}
                </div>

                <form
                  className="stack-form"
                  onSubmit={saveSystemAvatar}
                >
                  <label>
                    Choose system avatar

                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) =>
                        setSystemAvatarFile(e.target.files?.[0] || null)
                      }
                    />

                    <small className="muted">
                      JPG, PNG, or WEBP. Maximum size: 5 MB.
                    </small>
                  </label>

                  <div className="button-row">
                    <button
                      type="submit"
                      className="primary"
                      disabled={busy || !systemAvatarFile}
                    >
                      {busy ? 'Uploading...' : 'Update System Avatar'}
                    </button>

                    <button
                      type="button"
                      className="secondary"
                      onClick={() => setSystemAvatarFile(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </section>
            )}
          </div>
        )}

        {/* DASHBOARD */}
        {active === 'overview' && (
          <>
            <section className="stats-grid">
              {stats.map(([label, value]) => (
                <article className="stat-card" key={label}>
                  <span>{label}</span>
                  <strong>{value}</strong>
                </article>
              ))}
            </section>

            <section className="panel">
              <div className="panel-heading">
                <div>
                  <h2>Recent lesson plans</h2>
                  <p className="muted">
                    Latest submissions and their review status.
                  </p>
                </div>

                <button
                  type="button"
                  className="primary"
                  onClick={() => setActive('plans')}
                >
                  View lesson plans
                </button>
              </div>

              <PlanTable
                plans={plans.slice(0, 6)}
                principal={isPrincipal}
                onStatus={updatePlanStatus}
                onDelete={deletePlan}
              />
            </section>
          </>
        )}

        {/* LESSON PLANS */}
        {active === 'plans' && (
          <div className={`content-grid ${isPrincipal ? 'principal-plans-layout' : ''}`}>

            {/* TEACHER VIEW: SUBMISSION FORM */}
            {!isPrincipal && (
              <section className="panel">
                <div className="panel-heading">
                  <div>
                    <h2>
                      {editingPlan ? 'Edit lesson plan' : 'Submit a lesson plan'}
                    </h2>

                    <p className="muted">
                      Provide the week, subject, and lesson plan file.
                    </p>
                  </div>
                </div>

                <form className="stack-form" onSubmit={savePlan}>
                  <label>
                    Week starting

                    <input
                      type="date"
                      required
                      value={planForm.week_start}
                      onChange={(e) =>
                        setPlanForm({
                          ...planForm,
                          week_start: e.target.value,
                        })
                      }
                    />
                  </label>

                  <label>
                    Subject

                    <input
                      required
                      value={planForm.subject}
                      onChange={(e) =>
                        setPlanForm({
                          ...planForm,
                          subject: e.target.value,
                        })
                      }
                      placeholder="e.g. Mathematics"
                    />
                  </label>

                  <label>
                    Description

                    <textarea
                      rows="3"
                      value={planForm.description}
                      onChange={(e) =>
                        setPlanForm({
                          ...planForm,
                          description: e.target.value,
                        })
                      }
                      placeholder="Optional lesson plan description"
                    />
                  </label>

                  <label>
                    Lesson plan file

                    <input
                      type="file"
                      accept=".pdf,.doc,.docx"
                      onChange={(e) =>
                        setPlanForm({
                          ...planForm,
                          file: e.target.files?.[0] || null,
                        })
                      }
                    />
                  </label>

                  <div className="button-row">
                    <button
                      type="submit"
                      className="primary"
                      disabled={busy}
                    >
                      {busy
                        ? 'Saving...'
                        : editingPlan
                        ? 'Update plan'
                        : 'Submit plan'}
                    </button>

                    {editingPlan && (
                      <button
                        type="button"
                        className="secondary"
                        onClick={() => {
                          setEditingPlan(null);
                          setPlanForm(emptyPlan);
                        }}
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </form>
              </section>
            )}

            {/* BOTH ROLES: LESSON PLAN TABLE */}
            <section
              className={`panel wide-panel ${
                isPrincipal ? 'principal-review-panel' : ''
              }`}
            >
              <div className="panel-heading">
                <div>
                  <h2>
                    {isPrincipal ? 'Lesson plans for review' : 'Submitted plans'}
                  </h2>

                  <p className="muted">
                    {isPrincipal
                      ? 'Review submitted lesson plans and update their status.'
                      : 'Search and manage your lesson plan records.'}
                  </p>
                </div>
              </div>

              <div className="filters">
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={
                    isPrincipal
                      ? 'Search subject or teacher...'
                      : 'Search your subject or status...'
                  }
                />

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="all">All statuses</option>
                  <option value="submitted">Submitted</option>
                  <option value="approved">Approved</option>
                  <option value="returned">Returned</option>
                </select>
              </div>

              <PlanTable
                plans={visiblePlans}
                principal={isPrincipal}
                onStatus={updatePlanStatus}
                onDelete={deletePlan}
                onEdit={!isPrincipal ? (plan) => {
                  setEditingPlan(plan.id);

                  setPlanForm({
                    week_start: weekToDate(plan.week),
                    subject: plan.subject || '',
                    description: plan.description || '',
                    file: null,
                  });

                  window.scrollTo({
                    top: 0,
                    behavior: 'smooth',
                  });
                } : undefined}
              />
            </section>
          </div>
        )}

        {/* TEACHER MANAGEMENT */}
        {active === 'teachers' && isPrincipal && (
          <section className="content-grid">

            <div className="panel">
              <h2>{editingTeacher ? 'Edit teacher' : 'Add teacher'}</h2>

              <form className="stack-form" onSubmit={saveTeacher}>
                <label>
                  Full name

                  <input
                    required
                    value={teacherForm.name}
                    onChange={(e) =>
                      setTeacherForm({
                        ...teacherForm,
                        name: e.target.value,
                      })
                    }
                  />
                </label>

                <label>
                  Email

                  <input
                    type="email"
                    required
                    value={teacherForm.email}
                    onChange={(e) =>
                      setTeacherForm({
                        ...teacherForm,
                        email: e.target.value,
                      })
                    }
                  />
                </label>

                <label>
                  {editingTeacher ? 'New password (optional)' : 'Password'}

                  <input
                    type="password"
                    required={!editingTeacher}
                    value={teacherForm.password}
                    onChange={(e) =>
                      setTeacherForm({
                        ...teacherForm,
                        password: e.target.value,
                      })
                    }
                  />
                </label>

                <div className="button-row">
                  <button
                    type="submit"
                    className="primary"
                    disabled={busy}
                  >
                    {editingTeacher ? 'Save changes' : 'Add teacher'}
                  </button>

                  {editingTeacher && (
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => {
                        setEditingTeacher(null);
                        setTeacherForm(emptyTeacher);
                      }}
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            </div>

            <div className="panel">
              <h2>Teacher accounts</h2>

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Email</th>
                      <th>Action</th>
                    </tr>
                  </thead>

                  <tbody>
                    {teachers.map((teacher) => (
                      <tr key={teacher.id}>
                        <td>{teacher.name}</td>
                        <td>{teacher.email}</td>

                        <td>
                          <div className="button-row">
                            <button
                              type="button"
                              className="text-button"
                              onClick={() => {
                                setEditingTeacher(teacher.id);

                                setTeacherForm({
                                  name: teacher.name || '',
                                  email: teacher.email || '',
                                  password: '',
                                });
                              }}
                            >
                              Edit
                            </button>

                            <button
                              type="button"
                              className="text-button danger-text"
                              onClick={() => deleteTeacher(teacher.id)}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}

                    {!teachers.length && (
                      <tr>
                        <td colSpan="3" className="empty">
                          No teachers found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* REVIEW NOTES */}
        {active === 'reviews' && isPrincipal && (
          <section className="content-grid">

            <div className="panel">
              <h2>Add review note</h2>

              <form className="stack-form" onSubmit={saveNote}>
                <label>
                  Lesson plan

                  <select
                    required
                    value={noteForm.lesson_plan_id}
                    onChange={(e) =>
                      setNoteForm({
                        ...noteForm,
                        lesson_plan_id: e.target.value,
                      })
                    }
                  >
                    <option value="">Select a lesson plan</option>

                    {plans.map((plan) => (
                      <option key={plan.id} value={plan.id}>
                        {plan.subject} · {plan.teacher_name || 'Teacher'} · {dateLabel(plan.week)}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Feedback

                  <textarea
                    rows="5"
                    required
                    value={noteForm.note}
                    onChange={(e) =>
                      setNoteForm({
                        ...noteForm,
                        note: e.target.value,
                      })
                    }
                    placeholder="Write constructive feedback..."
                  />
                </label>

                <button
                  type="submit"
                  className="primary"
                  disabled={busy}
                >
                  Save review note
                </button>
              </form>
            </div>

            <div className="panel">
              <h2>Review history</h2>

              {notes.map((note) => (
                <article className="note-item" key={note.id}>
                  <div className="note-top">
                    <b>
                      {note.subject || `Lesson plan #${note.lesson_plan_id}`}
                    </b>

                    <button
                      type="button"
                      className="text-button danger-text"
                      onClick={() => deleteNote(note.id)}
                    >
                      Delete
                    </button>
                  </div>

                  <p>{note.note || note.feedback}</p>

                  <small className="muted">
                    {note.teacher_name || 'Teacher'} · {dateLabel(note.created_at)}
                  </small>
                </article>
              ))}

              {!notes.length && (
                <p className="empty">No review notes yet.</p>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

// LESSON PLAN TABLE
function PlanTable({
  plans,
  principal,
  onStatus,
  onDelete,
  onEdit,
}) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Week</th>
            <th>Subject</th>
            <th>Teacher</th>
            <th>Status</th>
            <th>File</th>
            <th>Actions</th>
          </tr>
        </thead>

        <tbody>
          {plans.map((plan) => (
            <tr key={plan.id}>
              <td>{dateLabel(plan.week)}</td>

              <td>
                <b>{plan.subject}</b>
              </td>

              <td>{plan.teacher_name || '—'}</td>

              <td>
                <span className={`status ${plan.status || 'submitted'}`}>
                  {plan.status || 'submitted'}
                </span>
              </td>

              <td>
                {plan.file_path ? (
                  <a
                    href={getFileUrl(plan.file_path)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Open file
                  </a>
                ) : (
                  'No file uploaded'
                )}
              </td>

              <td>
                <div className="button-row">
                  {principal ? (
                    <>
                      <button
                        type="button"
                        className="text-button"
                        disabled={plan.status !== 'submitted'}
                        onClick={() => onStatus(plan.id, 'approved')}
                      >
                        Approve
                      </button>

                      <button
                        type="button"
                        className="text-button"
                        disabled={plan.status !== 'submitted'}
                        onClick={() => onStatus(plan.id, 'returned')}
                      >
                        Return
                      </button>

                      <button
                        type="button"
                        className="text-button danger-text"
                        onClick={() => onDelete(plan.id)}
                      >
                        Delete
                      </button>
                    </>
                  ) : (
                    <>
                      {onEdit && (
                        <button
                          type="button"
                          className="text-button"
                          onClick={() => onEdit(plan)}
                        >
                          Edit
                        </button>
                      )}

                      <button
                        type="button"
                        className="text-button danger-text"
                        onClick={() => onDelete(plan.id)}
                      >
                        Delete
                      </button>
                    </>
                  )}
                </div>
              </td>
            </tr>
          ))}

          {!plans.length && (
            <tr>
              <td colSpan="6" className="empty">
                No lesson plans found.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
