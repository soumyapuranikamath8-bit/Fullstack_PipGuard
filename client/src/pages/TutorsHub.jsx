import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarDays,
  GraduationCap,
  Plus,
  Star,
  Trash2,
  X,
} from 'lucide-react';

import { useAuth } from '../context/AuthContext.jsx';
import TutorAvatar from '../components/TutorAvatar.jsx';
import {
  createTutor,
  getAdminTutors,
  getTutors,
  removeTutor,
  updateTutor,
} from '../api/tutors.api.js';
import './Tutors.css';

const formatCurrency = (value) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value);

const toLocalInput = (value) => {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

const emptyTutorForm = {
  name: '',
  photoUrl: '',
  experienceYears: '',
  expertise: '',
  bio: '',
  sessionFee: '',
  availabilitySlots: [{ startsAt: '', durationMinutes: '60' }],
};

const toTutorForm = (tutor) => ({
  name: tutor.name,
  photoUrl: tutor.photoUrl || '',
  experienceYears: String(tutor.experienceYears),
  expertise: tutor.expertise.join(', '),
  bio: tutor.bio,
  sessionFee: String(tutor.sessionFee),
  availabilitySlots: tutor.availabilitySlots?.length
    ? tutor.availabilitySlots.map((slot) => ({
        startsAt: toLocalInput(slot.startsAt),
        durationMinutes: String(slot.durationMinutes),
      }))
    : [{ startsAt: '', durationMinutes: '60' }],
});

function TutorsHub() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [tutors, setTutors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({ search: '', expertise: '', minExperience: '', maxFee: '' });
  const [formOpen, setFormOpen] = useState(false);
  const [editingTutor, setEditingTutor] = useState(null);
  const [form, setForm] = useState(emptyTutorForm);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const loadTutors = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      if (isAdmin) {
        const result = await getAdminTutors();
        const terms = filters.search.trim().toLowerCase();
        const expertise = filters.expertise.trim().toLowerCase();
        setTutors(result.tutors.filter((tutor) => (
          (!terms || `${tutor.name} ${tutor.bio} ${tutor.expertise.join(' ')}`.toLowerCase().includes(terms)) &&
          (!expertise || tutor.expertise.some((area) => area.toLowerCase().includes(expertise))) &&
          (!filters.minExperience || tutor.experienceYears >= Number(filters.minExperience)) &&
          (!filters.maxFee || tutor.sessionFee <= Number(filters.maxFee))
        )));
      } else {
        const result = await getTutors(
          Object.fromEntries(Object.entries(filters).filter(([, value]) => value))
        );
        setTutors(result.tutors);
      }
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load trading tutors.');
    } finally {
      setLoading(false);
    }
  }, [filters, isAdmin]);

  useEffect(() => {
    loadTutors();
  }, [loadTutors]);

  const setFilter = (event) => {
    const { name, value } = event.target;
    setFilters((current) => ({ ...current, [name]: value }));
  };

  const openNewTutor = () => {
    setEditingTutor(null);
    setForm(emptyTutorForm);
    setFormError('');
    setFormOpen(true);
  };

  const openEditTutor = (tutor) => {
    setEditingTutor(tutor);
    setForm(toTutorForm(tutor));
    setFormError('');
    setFormOpen(true);
  };

  const setSlot = (index, key, value) => {
    setForm((current) => ({
      ...current,
      availabilitySlots: current.availabilitySlots.map((slot, slotIndex) =>
        slotIndex === index ? { ...slot, [key]: value } : slot
      ),
    }));
  };

  const submitTutor = async (event) => {
    event.preventDefault();
    setSaving(true);
    setFormError('');

    try {
      const payload = {
        name: form.name.trim(),
        photoUrl: form.photoUrl.trim(),
        experienceYears: Number(form.experienceYears),
        expertise: form.expertise.split(',').map((area) => area.trim()).filter(Boolean),
        bio: form.bio.trim(),
        sessionFee: Number(form.sessionFee),
        availabilitySlots: form.availabilitySlots
          .filter((slot) => slot.startsAt)
          .map((slot) => ({
            startsAt: new Date(slot.startsAt).toISOString(),
            durationMinutes: Number(slot.durationMinutes),
          })),
      };

      if (editingTutor) await updateTutor(editingTutor._id, payload);
      else await createTutor(payload);

      setFormOpen(false);
      await loadTutors();
    } catch (submitError) {
      setFormError(
        submitError.response?.data?.errors?.map((item) => item.message).join(' ') ||
          submitError.response?.data?.message ||
          'Unable to save this tutor profile.'
      );
    } finally {
      setSaving(false);
    }
  };

  const deleteTutor = async (tutor) => {
    if (!window.confirm(`Remove ${tutor.name} from tutor discovery? Existing bookings will be preserved.`)) return;

    try {
      await removeTutor(tutor._id);
      await loadTutors();
    } catch (removeError) {
      setError(removeError.response?.data?.message || 'Unable to remove this tutor.');
    }
  };

  return (
    <div className="tutors-page">
      <header className="tutors-header">
        <button type="button" className="tutors-back" onClick={() => navigate('/')}>
          <ArrowLeft size={17} /> Dashboard
        </button>
        <div className="tutors-brand"><GraduationCap size={22} /><span>Pip<span>Guard</span></span></div>
        <div className="tutors-header-actions">
          <button type="button" className="tutors-secondary" onClick={() => navigate('/tutor-bookings')}>
            <CalendarDays size={16} /> My sessions
          </button>
          {isAdmin && <button type="button" className="tutors-primary" onClick={openNewTutor}><Plus size={16} /> Add tutor</button>}
        </div>
      </header>

      <main className="tutors-content">
        <section className="tutors-hero">
          <span className="tutors-eyebrow">LEARN FROM EXPERIENCED TRADERS</span>
          <h1>Trading <span>Tutors</span></h1>
          <p>Find practical guidance, compare fixed session fees, and book a time that works for you.</p>
        </section>

        <section className="tutors-filters" aria-label="Filter tutors">
          <label><span>Search</span><input name="search" value={filters.search} onChange={setFilter} placeholder="Name or topic" /></label>
          <label><span>Expertise</span><input name="expertise" value={filters.expertise} onChange={setFilter} placeholder="e.g. risk management" /></label>
          <label>
            <span>Minimum experience</span>
            <select name="minExperience" value={filters.minExperience} onChange={setFilter}>
              <option value="">Any experience</option><option value="1">1+ years</option><option value="3">3+ years</option><option value="5">5+ years</option><option value="10">10+ years</option>
            </select>
          </label>
          <label>
            <span>Maximum fee (₹)</span>
            <input name="maxFee" type="number" min="1" value={filters.maxFee} onChange={setFilter} placeholder="Any fee" />
          </label>
        </section>

        {error && <div className="tutors-alert" role="alert">{error}</div>}
        {loading ? (
          <div className="tutors-state">Loading tutor profiles…</div>
        ) : tutors.length ? (
          <section className="tutors-grid" aria-label="Available tutors">
            {tutors.map((tutor) => (
              <article className={`tutor-card${tutor.isActive === false ? ' inactive' : ''}`} key={tutor._id}>
                <div className="tutor-card-top">
                  <TutorAvatar tutor={tutor} />
                  <div className="tutor-rating">
                    <Star size={15} fill={tutor.reviewCount ? 'currentColor' : 'none'} />
                    <strong>{tutor.averageRating == null ? 'New' : tutor.averageRating.toFixed(1)}</strong>
                    <small>{tutor.reviewCount ? `${tutor.reviewCount} reviews` : 'No reviews yet'}</small>
                  </div>
                </div>
                <div className="tutor-card-heading">
                  <h2>{tutor.name}</h2>
                  {tutor.isActive === false && <span className="tutor-inactive-label">Removed</span>}
                </div>
                <p className="tutor-experience">{tutor.experienceYears} years of trading experience</p>
                <div className="tutor-expertise">
                  {tutor.expertise.map((area) => <span key={area}>{area}</span>)}
                </div>
                <p className="tutor-bio">{tutor.bio}</p>
                <div className="tutor-card-footer">
                  <div><small>Fixed session fee</small><strong>{formatCurrency(tutor.sessionFee)}</strong></div>
                  {tutor.isActive !== false && (
                    <button type="button" className="tutors-primary" onClick={() => navigate(`/tutors/${tutor._id}`)}>
                      View profile
                    </button>
                  )}
                </div>
                {isAdmin && (
                  <div className="tutor-admin-actions">
                    <button type="button" className="tutors-secondary" onClick={() => openEditTutor(tutor)}>Edit profile</button>
                    {tutor.isActive !== false && (
                      <button type="button" className="tutor-remove-button" onClick={() => deleteTutor(tutor)}>
                        <Trash2 size={15} /> Remove
                      </button>
                    )}
                  </div>
                )}
              </article>
            ))}
          </section>
        ) : (
          <div className="tutors-state tutors-empty">
            <GraduationCap size={38} />
            <h2>{Object.values(filters).some(Boolean) ? 'No tutors match those filters' : 'No tutor profiles published yet'}</h2>
            <p>{isAdmin ? 'Add a verified tutor profile and session availability to publish it.' : 'Please check back soon for available tutors.'}</p>
            {isAdmin && <button type="button" className="tutors-primary" onClick={openNewTutor}><Plus size={16} /> Add the first tutor</button>}
          </div>
        )}
      </main>

      {formOpen && (
        <div className="tutors-modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setFormOpen(false);
        }}>
          <section className="tutors-modal" role="dialog" aria-modal="true" aria-labelledby="tutor-form-title">
            <div className="tutors-modal-heading">
              <div><span className="tutors-eyebrow">ADMIN · TUTOR DIRECTORY</span><h2 id="tutor-form-title">{editingTutor ? 'Edit tutor' : 'Add tutor'}</h2></div>
              <button type="button" className="tutors-icon-button" aria-label="Close form" onClick={() => setFormOpen(false)}><X size={20} /></button>
            </div>
            {formError && <div className="tutors-alert" role="alert">{formError}</div>}
            <form onSubmit={submitTutor}>
              <div className="tutors-form-grid">
                <label><span>Tutor name</span><input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required minLength="2" maxLength="120" /></label>
                <label><span>Profile photo URL (optional)</span><input type="url" value={form.photoUrl} onChange={(event) => setForm({ ...form, photoUrl: event.target.value })} /></label>
                <label><span>Experience (years)</span><input type="number" min="0" max="80" step="0.5" value={form.experienceYears} onChange={(event) => setForm({ ...form, experienceYears: event.target.value })} required /></label>
                <label><span>Fixed session fee (₹)</span><input type="number" min="1" step="1" value={form.sessionFee} onChange={(event) => setForm({ ...form, sessionFee: event.target.value })} required /></label>
                <label className="tutors-form-wide"><span>Expertise areas (comma separated)</span><input value={form.expertise} onChange={(event) => setForm({ ...form, expertise: event.target.value })} placeholder="Risk management, swing trading" required /></label>
                <label className="tutors-form-wide"><span>Biography</span><textarea value={form.bio} onChange={(event) => setForm({ ...form, bio: event.target.value })} rows="4" minLength="30" maxLength="2500" required /></label>
                <div className="tutors-form-wide">
                  <div className="tutors-slots-heading"><span>Available session times</span><button type="button" className="tutors-secondary" onClick={() => setForm({ ...form, availabilitySlots: [...form.availabilitySlots, { startsAt: '', durationMinutes: '60' }] })}><Plus size={15} /> Add time</button></div>
                  <div className="tutors-slot-list">
                    {form.availabilitySlots.map((slot, index) => (
                      <div className="tutors-slot-editor" key={`slot-${index}`}>
                        <input
                          type="datetime-local"
                          aria-label={`Session date and time ${index + 1}`}
                          value={slot.startsAt}
                          onChange={(event) => setSlot(index, 'startsAt', event.target.value)}
                        />
                        <select
                          aria-label={`Session length ${index + 1}`}
                          value={slot.durationMinutes}
                          onChange={(event) => setSlot(index, 'durationMinutes', event.target.value)}
                        >
                          <option value="30">30 min</option><option value="45">45 min</option><option value="60">60 min</option><option value="90">90 min</option><option value="120">120 min</option>
                        </select>
                        <button type="button" className="tutor-remove-button" aria-label={`Remove session time ${index + 1}`} onClick={() => setForm({ ...form, availabilitySlots: form.availabilitySlots.filter((_, slotIndex) => slotIndex !== index) })}><Trash2 size={15} /></button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <p className="tutors-form-note">Fees are displayed for booking clarity. PipGuard does not collect payment.</p>
              <div className="tutors-modal-actions">
                <button type="button" className="tutors-secondary" onClick={() => setFormOpen(false)}>Cancel</button>
                <button type="submit" className="tutors-primary" disabled={saving}>{saving ? 'Saving…' : editingTutor ? 'Save changes' : 'Publish tutor'}</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}

export default TutorsHub;