import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, Clock3, GraduationCap, Star } from 'lucide-react';

import TutorAvatar from '../components/TutorAvatar.jsx';
import { createTutorBooking, getTutor } from '../api/tutors.api.js';
import './Tutors.css';

const formatCurrency = (value) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value);

const formatSlot = (value) =>
  new Date(value).toLocaleString('en-IN', {
    dateStyle: 'full',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  });

function TutorDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [tutor, setTutor] = useState(null);
  const [selectedSlot, setSelectedSlot] = useState('');
  const [loading, setLoading] = useState(true);
  const [booking, setBooking] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getTutor(id)
      .then((result) => {
        if (active) setTutor(result.tutor);
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || 'Unable to load this tutor profile.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  const bookSession = async () => {
    if (!selectedSlot) return;
    setBooking(true);
    setError('');

    try {
      const result = await createTutorBooking(tutor._id, selectedSlot);
      navigate(`/tutor-bookings/${result.booking._id}/confirmation`);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to book that session.');
      setBooking(false);
    }
  };

  return (
    <div className="tutors-page">
      <header className="tutors-header">
        <button type="button" className="tutors-back" onClick={() => navigate('/tutors')}>
          <ArrowLeft size={17} /> Tutors
        </button>
        <div className="tutors-brand"><GraduationCap size={22} /><span>Pip<span>Guard</span></span></div>
        <button type="button" className="tutors-secondary" onClick={() => navigate('/tutor-bookings')}>
          <CalendarDays size={16} /> My sessions
        </button>
      </header>

      <main className="tutors-content">
        {loading ? <div className="tutors-state">Loading tutor profile…</div> : error && !tutor ? (
          <div className="tutors-alert" role="alert">{error}</div>
        ) : tutor && (
          <>
            <section className="tutor-detail-card">
              <div className="tutor-detail-profile">
                <TutorAvatar tutor={tutor} large />
                <div>
                  <span className="tutors-eyebrow">TRADING TUTOR</span>
                  <h1>{tutor.name}</h1>
                  <p>{tutor.experienceYears} years of experience</p>
                  <div className="tutor-rating detail-rating">
                    <Star size={16} fill={tutor.reviewCount ? 'currentColor' : 'none'} />
                    <strong>{tutor.averageRating == null ? 'No rating yet' : tutor.averageRating.toFixed(1)}</strong>
                    <small>{tutor.reviewCount ? `${tutor.reviewCount} student reviews` : 'No student reviews yet'}</small>
                  </div>
                </div>
              </div>
              <div className="tutor-detail-bio">
                <h2>About</h2>
                <p>{tutor.bio}</p>
                <h2>Areas of expertise</h2>
                <div className="tutor-expertise">
                  {tutor.expertise.map((area) => <span key={area}>{area}</span>)}
                </div>
              </div>
            </section>

            <section className="tutor-booking-card">
              <div className="tutor-booking-price">
                <span>Fixed fee per session</span>
                <strong>{formatCurrency(tutor.sessionFee)}</strong>
                <small>No payment is collected by PipGuard.</small>
              </div>
              <div className="tutor-availability">
                <h2><CalendarDays size={18} /> Available sessions</h2>
                {tutor.availabilitySlots.length ? (
                  <div className="tutor-slot-options">
                    {tutor.availabilitySlots.map((slot) => {
                      const startsAt = new Date(slot.startsAt).toISOString();
                      return (
                        <label className={selectedSlot === startsAt ? 'selected' : ''} key={startsAt}>
                          <input
                            type="radio"
                            name="tutor-slot"
                            value={startsAt}
                            checked={selectedSlot === startsAt}
                            onChange={() => setSelectedSlot(startsAt)}
                          />
                          <span><strong>{formatSlot(slot.startsAt)}</strong><small><Clock3 size={13} /> {slot.durationMinutes} minutes</small></span>
                        </label>
                      );
                    })}
                  </div>
                ) : <p className="tutors-muted">No future times are available. Please check back later.</p>}
              </div>
              {error && <div className="tutors-alert" role="alert">{error}</div>}
              <button
                type="button"
                className="tutors-primary tutor-book-submit"
                disabled={!selectedSlot || booking}
                onClick={bookSession}
              >
                {booking ? 'Confirming…' : 'Book this session'}
              </button>
            </section>

            <section className="tutor-reviews">
              <div className="tutor-reviews-heading">
                <div><h2>Student reviews</h2><p>Reviews are from booked PipGuard sessions.</p></div>
                <span><Star size={15} fill="currentColor" /> {tutor.averageRating == null ? '—' : tutor.averageRating.toFixed(1)} · {tutor.reviewCount}</span>
              </div>
              {tutor.reviews.length ? (
                <div className="tutor-review-list">
                  {tutor.reviews.map((review) => (
                    <article className="tutor-review" key={`${review.createdAt}-${review.studentName}`}>
                      <div><strong>{review.studentName}</strong><span><Star size={13} fill="currentColor" /> {review.rating}/5</span></div>
                      <p>{review.comment}</p>
                      <small>{new Date(review.createdAt).toLocaleDateString('en-IN', { dateStyle: 'medium' })}</small>
                    </article>
                  ))}
                </div>
              ) : <p className="tutors-muted tutor-no-reviews">No student reviews yet. Verified session feedback will appear here.</p>}
            </section>
          </>
        )}
      </main>
    </div>
  );
}

export default TutorDetails;
