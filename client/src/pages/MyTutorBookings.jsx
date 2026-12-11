import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, CalendarDays, Clock3, GraduationCap } from 'lucide-react';

import { getMyTutorBookings } from '../api/tutors.api.js';
import './Tutors.css';

const formatCurrency = (value) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value);

const formatSlot = (value) =>
  new Date(value).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  });

function MyTutorBookings() {
  const navigate = useNavigate();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getMyTutorBookings()
      .then((result) => {
        if (active) setBookings(result.bookings);
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || 'Unable to load your sessions.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="tutors-page">
      <header className="tutors-header">
        <button type="button" className="tutors-back" onClick={() => navigate('/tutors')}>
          <ArrowLeft size={17} /> Tutors
        </button>
        <div className="tutors-brand"><GraduationCap size={22} /><span>Pip<span>Guard</span></span></div>
        <span className="tutors-header-spacer" />
      </header>
      <main className="tutors-content">
        <section className="tutors-hero">
          <span className="tutors-eyebrow">YOUR LEARNING SESSIONS</span>
          <h1>My <span>Bookings</span></h1>
          <p>Review upcoming sessions and revisit booking confirmations.</p>
        </section>

        {error && <div className="tutors-alert" role="alert">{error}</div>}
        {loading ? <div className="tutors-state">Loading your sessions…</div> : bookings.length ? (
          <section className="tutor-booking-list">
            {bookings.map((booking) => {
              const isPast = new Date(booking.startsAt) <= new Date();
              const status = booking.status === 'cancelled' ? 'Cancelled' : isPast ? 'Completed' : 'Confirmed';
              return (
                <article className="tutor-booking-row" key={booking._id}>
                  <div>
                    <span className="tutors-eyebrow">{status}</span>
                    <h2>{booking.tutorName}</h2>
                    <p><CalendarDays size={15} /> {formatSlot(booking.startsAt)}</p>
                    <p><Clock3 size={15} /> {booking.durationMinutes} minutes · {formatCurrency(booking.sessionFee)}</p>
                    {isPast && booking.status !== 'cancelled' && (
                      <small>{booking.hasReviewed ? 'Review submitted' : 'You can leave feedback from the confirmation page.'}</small>
                    )}
                  </div>
                  <button type="button" className="tutors-secondary" onClick={() => navigate(`/tutor-bookings/${booking._id}/confirmation`)}>
                    View confirmation
                  </button>
                </article>
              );
            })}
          </section>
        ) : (
          <div className="tutors-state tutors-empty">
            <CalendarDays size={38} />
            <h2>No sessions booked yet</h2>
            <p>Find a tutor and choose one of their available times.</p>
            <button type="button" className="tutors-primary" onClick={() => navigate('/tutors')}>Explore tutors</button>
          </div>
        )}
      </main>
    </div>
  );
}

export default MyTutorBookings;
