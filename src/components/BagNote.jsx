// The small note "Added to your bag" near the bag icon (at the bottom on phones).
// There is only one, so adding quickly never makes a pile of notes.
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';

const OPEN_MS = 3000;

export default function BagNote({ addedCount }) {
  const [isOpen, setIsOpen] = useState(false);
  // true while the mouse or the keyboard is on the note, so it does not close under someone's hand.
  const [isHeld, setIsHeld] = useState(false);

  // Open it each time something is added.
  useEffect(() => {
    if (addedCount > 0) {
      setIsOpen(true);
    }
  }, [addedCount]);

  // Close it by itself. A new add starts the 3 seconds again.
  useEffect(() => {
    if (!isOpen || isHeld) {
      return;
    }
    const timer = setTimeout(() => setIsOpen(false), OPEN_MS);
    return () => clearTimeout(timer);
  }, [isOpen, isHeld, addedCount]);

  function handleViewBag() {
    setIsHeld(false);
    setIsOpen(false);
  }

  // role="status" is always on the page, so screen readers read what appears inside it.
  // The new key makes them read it again when something else is added.
  return (
    <div className="bag-note-area" role="status">
      {isOpen && (
        <div
          key={addedCount}
          className="bag-note"
          onPointerEnter={() => setIsHeld(true)}
          onPointerLeave={() => setIsHeld(false)}
          onFocus={() => setIsHeld(true)}
          onBlur={() => setIsHeld(false)}
        >
          <span>Added to your bag</span>
          <Link className="link-button" to="/bag" onClick={handleViewBag}>
            View bag
          </Link>
        </div>
      )}
    </div>
  );
}
