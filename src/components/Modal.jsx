// A pop-up box on top of the page. Whatever we put between <Modal> and </Modal> comes in as "children".
// wide makes the box bigger, for longer forms like checkout.
//
// It is the browser's own <dialog>: Escape closes it, the Tab key stays inside,
// and after closing the keyboard is back on the button that opened it.
import { useLayoutEffect, useRef } from 'react';

export default function Modal({ title, onClose, wide, children }) {
  const dialogRef = useRef(null);
  const titleRef = useRef(null);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    titleRef.current.focus(); // screen readers start with the title
    return () => dialog.close();
  }, []);

  // Escape: let React remove the pop-up, so the page always knows if it is open.
  function handleCancel(event) {
    event.preventDefault();
    onClose();
  }

  function handleClick(event) {
    // The dark area around the box belongs to the dialog itself. Everything else is inside the box.
    if (event.target === dialogRef.current) {
      onClose();
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className={wide ? 'modal modal-wide' : 'modal'}
      aria-labelledby="modal-title"
      onCancel={handleCancel}
      onClick={handleClick}
    >
      <div className="modal-box">
        <h2 className="modal-title" id="modal-title" ref={titleRef} tabIndex={-1}>
          {title}
        </h2>
        {children}
      </div>
    </dialog>
  );
}
