// Match the outputs of template.yaml before Amplify publishes a bundle.
const { VITE_API, VITE_CLIENT, VITE_POOL } = process.env;
const endpoint =
  /^https:\/\/[a-z0-9]+\.execute-api\.([a-z0-9-]+)\.amazonaws\.com$/.exec(
    VITE_API ?? "",
  );
if (
  (!endpoint &&
    !/^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(VITE_API ?? "")) ||
  !/^[a-z0-9-]+_[a-zA-Z0-9]+$/.test(VITE_POOL ?? "") ||
  (endpoint && VITE_POOL.split("_")[0] !== endpoint[1]) ||
  !/^[a-z0-9]{1,128}$/.test(VITE_CLIENT ?? "")
) {
  throw new Error(
    "Set VITE_API, VITE_CLIENT and VITE_POOL from the same regional stack. Use the HTTPS API origin without a trailing slash.",
  );
}
