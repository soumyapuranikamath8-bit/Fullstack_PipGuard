import { useState } from 'react';

function TutorAvatar({ tutor, large = false }) {
  const [imageFailed, setImageFailed] = useState(false);

  if (tutor.photoUrl && !imageFailed) {
    return (
      <img
        className={`tutors-avatar${large ? ' large' : ''}`}
        src={tutor.photoUrl}
        alt={`${tutor.name} profile`}
        onError={() => setImageFailed(true)}
      />
    );
  }

  return (
    <div className={`tutors-avatar tutors-avatar-fallback${large ? ' large' : ''}`} aria-hidden="true">
      {tutor.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}
    </div>
  );
}

export default TutorAvatar;
