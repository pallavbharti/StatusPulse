const dns = require("dns").promises;
const net = require("net");

// Ye IP private/internal hai kya? (localhost, ghar/office network, cloud metadata)
const isPrivateIp = (ip) => {
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    // ::ffff:127.0.0.1 jaise IPv4-mapped address ko IPv4 ki tarah check karo
    if (lower.startsWith("::ffff:")) {
      return isPrivateIp(lower.replace("::ffff:", ""));
    }
    return (
      lower === "::1" ||
      lower === "::" ||
      lower.startsWith("fc") ||
      lower.startsWith("fd") ||
      lower.startsWith("fe80")
    );
  }

  const [a, b] = ip.split(".").map(Number);
  if (a === 10) return true;                          // private network
  if (a === 127) return true;                         // localhost
  if (a === 0) return true;
  if (a === 169 && b === 254) return true;            // cloud metadata (Azure/AWS)
  if (a === 172 && b >= 16 && b <= 31) return true;   // private network
  if (a === 192 && b === 168) return true;            // ghar ka wifi network
  if (a === 100 && b >= 64 && b <= 127) return true;  // carrier NAT
  return false;
};

// Domain ko IP mein badlo aur check karo ki koi bhi IP private na ho
const checkSafeUrl = async (url) => {
  const { hostname } = new URL(url);
  const host = hostname.replace(/^\[|\]$/g, ""); // [::1] -> ::1

  let addresses;
  try {
    addresses = await dns.lookup(host, { all: true });
  } catch (err) {
    throw new Error("Domain not found");
  }

  const isBlocked = addresses.some((addr) => isPrivateIp(addr.address));
  if (isBlocked) {
    throw new Error("Private/internal URLs are not allowed");
  }
};

const validateMonitorData = async (req) => {
  const { name, url, intervalSeconds } = req.body;

  if (!name || name.trim().length === 0 || name.length > 100) {
    throw new Error("Name is not valid");
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(url);
  } catch (err) {
    throw new Error("URL is not valid");
  }

  const allowedProtocols = ["http:", "https:"];
  if (!allowedProtocols.includes(parsedUrl.protocol)) {
    throw new Error("Only http and https URLs are allowed");
  }

  const allowedIntervals = [60, 300, 600]; // 1 min, 5 min, 10 min
  if (intervalSeconds !== undefined && !allowedIntervals.includes(intervalSeconds)) {
    throw new Error("Interval must be 60, 300 or 600 seconds");
  }

  await checkSafeUrl(url);
};

module.exports = { validateMonitorData, checkSafeUrl };
