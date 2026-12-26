export function ReloadButton() {
  return (
    <button
      className="underline"
      onClick={() => location.reload()}
      type="button"
    >
      Reload the page
    </button>
  );
}
