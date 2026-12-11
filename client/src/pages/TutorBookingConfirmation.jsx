import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarCheck, Clock3, GraduationCap } from 'lucide-react';

import { createTutorReview, getTutorBooking } from '../api/tutors.api.js';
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

function TutorBookingConfirmation() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [rating, setRating] = useState('5');
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewMessage, setReviewMessage] = useState('');

  const loadBooking = async () => {
    setLoading(true);
    setError('');
    try {
      const result = await getTutorBooking(id);
      setBooking(result.booking);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load this booking.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    getTutorBooking(id)
      .then((result) => {
        if (active) setBooking(result.booking);
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || 'Unable to load this booking.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  const submitReview = async (event) => {
    event.preventDefault();
    setSubmittingReview(true);
    setReviewMessage('');
    setError('');

    try {
      await createTutorReview(id, { rating: Number(rating), comment: comment.trim() });
      setReviewMessage('Thank you. Your verified session review has been added.');
      setComment('');
      await loadBooking();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to submit your review.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const isPast = booking && new Date(booking.startsAt) <= new Date();
  const canReview = booking && isPast && booking.status !== 'cancelled' && !booking.hasReviewed;

  return (
    <div className="tutors-page">
      <header className="tutors-header">
        <button type="button" className="tutors-back" onClick={() => navigate('/tutor-bookings')}>
          <ArrowLeft size={17} /> My sessions
        </button>
        <div className="tutors-brand"><GraduationCap size={22} /><span>Pip<span>Guard</span></span></div>
        <button type="button" className="tutors-secondary" onClick={() => navigate('/tutors')}>Explore tutors</button>
      </header>
      <main className="tutors-content">
        {loading ? <div className="tutors-state">Loading booking confirmation…</div> : error && !booking ? (
          <div className="tutors-alert" role="alert">{error}</div>
        ) : booking && (
          <section className="booking-confirmation">
            <div className="booking-confirmation-icon"><CalendarCheck size={34} /></div>
            <span className="tutors-eyebrow">{booking.status === 'cancelled' ? 'BOOKING CANCELLED' : 'SESSION BOOKED'}</span>
            <h1>{booking.status === 'cancelled' ? 'Booking details' : 'Booking confirmed'}</h1>
            <p className="booking-confirmation-subtitle">Your session details are saved to your PipGuard account.</p>

            <div className="booking-confirmation-card">
              <div><span>Tutor</span><strong>{booking.tutorName}</strong></div>
              <div><span>Date and time (India)</span><strong>{formatSlot(booking.startsAt)}</strong></div>
              <div><span>Duration</span><strong><Clock3 size={15} /> {booking.durationMinutes} minutes</strong></div>
              <div><span>Fixed session fee</span><strong>{formatCurrency(booking.sessionFee)}</strong></div>
              <div><span>Booking reference</span><strong>{booking._id}</strong></div>
            </div>
            <p className="booking-no-payment">PipGuard does not collect payment. The displayed fixed fee is for booking clarity only.</p>

            {error && <div className="tutors-alert" role="alert">{error}</div>}
            {reviewMessage && <div className="tutors-success" role="status">{reviewMessage}</div>}
            {booking.hasReviewed && <p className="tutors-muted">You have already reviewed this completed session.</p>}
            {canReview && (
              <form className="tutor-review-form" onSubmit={submitReview}>
                <h2>How was your session?</h2>
                <label><span>Rating</span><select value={rating} onChange={(event) => setRating(event.target.value)}><option value="5">5 — Excellent</option><option value="4">4 — Good</option><option value="3">3 — Okay</option><option value="2">2 — Needs improvement</option><option value="1">1 — Poor</option></select></label>
                <label><span>Review</span><textarea value={comment} onChange={(event) => setComment(event.target.value)} minLength="10" maxLength="2000" rows="3" required placeholder="Share useful feedback for other learners." /></label>
                <button type="submit" className="tutors-primary" disabled={submittingReview}>{submittingReview ? 'Submitting…' : 'Submit review'}</button>
              </form>
            )}

            <div className="booking-confirmation-actions">
              <button type="button" className="tutors-secondary" onClick={() => navigate('/tutor-bookings')}>My sessions</button>
              <button type="button" className="tutors-primary" onClick={() => navigate('/tutors')}>Find another tutor</button>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

export default TutorBookingConfirmation;
