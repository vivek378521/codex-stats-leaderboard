const form = document.querySelector(".request");
const endpoint = document.querySelector("#endpoint");
const copy = form.querySelector("[data-copy-target]");
endpoint.parentElement.hidden = false;
copy.hidden = false;
function updateRequest() {
  const url = new URL(form.action);
  for (const [key, value] of new FormData(form)) {
    if (value && !(key === "offset" && value === "0")) url.searchParams.set(key, value);
  }
  endpoint.textContent = url.href;
  copy.disabled = !form.matches(":valid");
}
form.addEventListener("input", updateRequest);
window.addEventListener("pageshow", updateRequest);
updateRequest();
