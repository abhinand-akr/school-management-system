import { useEffect, useState } from "react";
import axios from "axios";
import "./MyProfile.css";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";

export default function MyProfile({ token, className = "" }) {
  const [profile, setProfile] = useState(null);
  const [studentProfile, setStudentProfile] = useState(null);
  const [activeTab, setActiveTab] = useState("info");

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [emergencyContact, setEmergencyContact] = useState("");
  const [bloodGroup, setBloodGroup] = useState("");
  const [gender, setGender] = useState("");
  const [profilePhoto, setProfilePhoto] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const headers = { Authorization: `Bearer ${token}` };

  async function load() {
    setLoading(true);
    setError("");
    try {
      const r = await axios.get(`${API_BASE}/users/me`, { headers });
      const u = r.data?.user || {};
      const s = r.data?.studentProfile || null;
      setProfile(u);
      setStudentProfile(s);

      setName(u.name || "");
      if (u.role === "student" && s) {
        setPhone(s.phone || "");
        setAddress(s.address || "");
        setEmergencyContact(s.emergencyContact || "");
        setBloodGroup(s.bloodGroup || "");
        setGender(s.gender || "");
        setProfilePhoto(s.profilePhoto || "");
      } else {
        setPhone(u.staffProfile?.phone || "");
        setAddress(u.staffProfile?.address || "");
        setEmergencyContact(u.staffProfile?.emergencyContact || "");
        setGender(u.staffProfile?.gender || "");
      }
    } catch (e) {
      setError(e.response?.data?.message || "Unable to load your profile.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [token]);

  async function saveProfile(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const payload = { name, phone, address, emergencyContact };
      if (profile?.role === "student") {
        payload.bloodGroup = bloodGroup;
        payload.profilePhoto = profilePhoto;
      } else {
        payload.gender = gender;
      }
      const r = await axios.patch(`${API_BASE}/users/me`, payload, { headers });
      setProfile(r.data?.user || profile);
      if (r.data?.studentProfile) setStudentProfile(r.data?.studentProfile);
      setMessage("Profile updated successfully.");
    } catch (e) {
      setError(e.response?.data?.message || "Unable to update your profile.");
    } finally {
      setSaving(false);
    }
  }

  async function updatePassword(e) {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setError("New passwords do not match.");
      return;
    }
    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters long.");
      return;
    }
    setChangingPassword(true);
    setError("");
    setMessage("");
    try {
      await axios.patch(
        `${API_BASE}/users/me/password`,
        { currentPassword, newPassword },
        { headers }
      );
      setMessage("Password changed successfully.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (e) {
      setError(e.response?.data?.message || "Unable to change password.");
    } finally {
      setChangingPassword(false);
    }
  }

  const workspaceClassName = `profile-workspace ${className}`.trim();

  if (loading) {
    return <div className={workspaceClassName}><p className="profile-loading">Loading profile…</p></div>;
  }

  return (
    <div className={workspaceClassName}>
      <h2 className="profile-title">My Profile</h2>

      <div className="profile-tabs" role="tablist" aria-label="Profile sections">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "info"}
          onClick={() => setActiveTab("info")}
          className={`profile-tab${activeTab === "info" ? " is-active" : ""}`}
        >
          Profile Information
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "password"}
          onClick={() => setActiveTab("password")}
          className={`profile-tab${activeTab === "password" ? " is-active" : ""}`}
        >
          Change Password
        </button>
      </div>

      {error && <div className="profile-feedback is-error" role="alert">{error}</div>}
      {message && <div className="profile-feedback is-success" role="status">{message}</div>}

      {activeTab === "info" && (
        <form onSubmit={saveProfile} className="profile-form">
          <section className="profile-section-card">
            <h3 className="profile-section-title">Institutional Details</h3>
            <div className="profile-fields-grid">
              <div className="profile-field">
                <label>Role</label>
                <input value={profile?.role?.toUpperCase() || ""} readOnly />
              </div>
              <div className="profile-field">
                <label>Login ID</label>
                <input value={profile?.loginId || "Not assigned"} readOnly />
              </div>
              <div className="profile-field">
                <label>Email Address</label>
                <input value={profile?.email || ""} readOnly />
              </div>

              {profile?.role === "student" && studentProfile && (
                <>
                  <div className="profile-field">
                    <label>Admission Number</label>
                    <input value={studentProfile.admissionNumber || ""} readOnly />
                  </div>
                  <div className="profile-field">
                    <label>Class & Section</label>
                    <input value={`${studentProfile.className || ""} - ${studentProfile.section || ""}`} readOnly />
                  </div>
                  <div className="profile-field">
                    <label>Academic Year</label>
                    <input value={studentProfile.academicYear || ""} readOnly />
                  </div>
                </>
              )}

              {profile?.role !== "student" && profile?.staffProfile && (
                <>
                  <div className="profile-field">
                    <label>Employee ID</label>
                    <input value={profile.staffProfile.employeeId || "Not assigned"} readOnly />
                  </div>
                  <div className="profile-field">
                    <label>Designation & Dept</label>
                    <input value={`${profile.staffProfile.designation || "Staff"} / ${profile.staffProfile.department || "General"}`} readOnly />
                  </div>
                </>
              )}
            </div>
            <p className="profile-help-text">Login ID, role, and institutional records are managed by the institution administrator.</p>
          </section>

          <section className="profile-section-card">
            <h3 className="profile-section-title">Personal Information & Contact</h3>
            <div className="profile-fields-grid">
              <div className="profile-field profile-field-wide">
                <label>Full Name</label>
                <input required maxLength={120} value={name} onChange={e => setName(e.target.value)} />
              </div>

              <div className="profile-field">
                <label>Phone Number</label>
                <input value={phone} onChange={e => setPhone(e.target.value)} placeholder="e.g. +1234567890" />
              </div>
              <div className="profile-field">
                <label>Emergency Contact</label>
                <input value={emergencyContact} onChange={e => setEmergencyContact(e.target.value)} placeholder="Emergency contact name/phone" />
              </div>

              {profile?.role === "student" && (
                <>
                  <div className="profile-field">
                    <label>Blood Group</label>
                    <input value={bloodGroup} onChange={e => setBloodGroup(e.target.value)} placeholder="e.g. O+" />
                  </div>
                  <div className="profile-field">
                    <label>Profile Photo URL</label>
                    <input value={profilePhoto} onChange={e => setProfilePhoto(e.target.value)} placeholder="https://..." />
                  </div>
                </>
              )}

              {profile?.role !== "student" && (
                <div className="profile-field profile-field-wide">
                  <label>Gender</label>
                  <select value={gender} onChange={e => setGender(e.target.value)}>
                    <option value="">Select Gender</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              )}

              <div className="profile-field profile-field-wide">
                <label>Address</label>
                <textarea rows="3" value={address} onChange={e => setAddress(e.target.value)} placeholder="Residential address..." />
              </div>
            </div>
          </section>

          <button type="submit" disabled={saving} className="profile-submit-button">
            {saving ? "Saving Changes…" : "Save Profile"}
          </button>
        </form>
      )}

      {activeTab === "password" && (
        <form onSubmit={updatePassword} className="profile-section-card profile-password-form">
          <h3 className="profile-section-title">Change Account Password</h3>
          <div className="profile-field">
            <label>Current Password</label>
            <input type="password" required value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} />
          </div>
          <div className="profile-field">
            <label>New Password (min 8 characters)</label>
            <input type="password" required minLength={8} value={newPassword} onChange={e => setNewPassword(e.target.value)} />
          </div>
          <div className="profile-field">
            <label>Confirm New Password</label>
            <input type="password" required minLength={8} value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} />
          </div>
          <button type="submit" disabled={changingPassword} className="profile-submit-button">
            {changingPassword ? "Updating Password…" : "Update Password"}
          </button>
        </form>
      )}
    </div>
  );
}
