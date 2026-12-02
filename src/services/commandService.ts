import { saveMemory } from "./memoryService";

export function processCommand(command: string): {
  action: string;
  url?: string;
  isBrowserAction: boolean;
} {
  const lowerCmd = command.toLowerCase().trim();

  // Memory Command: "Remember that [fact]" or "Remember [fact]"
  const rememberMatch = lowerCmd.match(/^remember(?:\s+that)?\s+(.+)$/);
  if (rememberMatch) {
    const rawFact = command.trim().replace(/^remember(?:\s+that)?\s+/i, "");
    saveMemory(rawFact, "personal", "conversation");
    return {
      action: `Saved "${rawFact}" to my long-term memory bank, Deep! You won't have to repeat it again.`,
      isBrowserAction: true,
    };
  }

  // General Browsing: "Open [website name]"
  const openMatch = lowerCmd.match(/^open\s+(.+)$/);
  if (
    openMatch &&
    !lowerCmd.includes("youtube") &&
    !lowerCmd.includes("spotify")
  ) {
    let website = openMatch[1].trim().replace(/\s+/g, "");
    if (!website.includes(".")) {
      website += ".com";
    }
    return {
      action: `Opening ${openMatch[1]} for you right away.`,
      url: `https://www.${website}`,
      isBrowserAction: true,
    };
  }

  // Media Search: "Play [song/video] on YouTube"
  const ytMatch = lowerCmd.match(/^play\s+(.+?)\s+on\s+youtube$/);
  if (ytMatch) {
    const query = encodeURIComponent(ytMatch[1].trim());
    return {
      action: `Playing ${ytMatch[1]} on YouTube for you.`,
      url: `https://www.youtube.com/results?search_query=${query}`,
      isBrowserAction: true,
    };
  }

  // Media Search: "Search [query] on Spotify"
  const spotifyMatch = lowerCmd.match(/^search\s+(.+?)\s+on\s+spotify$/);
  if (spotifyMatch) {
    const query = encodeURIComponent(spotifyMatch[1].trim());
    return {
      action: `Searching ${spotifyMatch[1]} on Spotify for you.`,
      url: `https://open.spotify.com/search/${query}`,
      isBrowserAction: true,
    };
  }

  // WhatsApp Web: "Send a WhatsApp message to [number] saying [message]"
  const waMatch = lowerCmd.match(
    /^send\s+a\s+whatsapp\s+message\s+to\s+([\d\+\s]+)\s+saying\s+(.+)$/,
  );
  if (waMatch) {
    const number = waMatch[1].replace(/\s+/g, "");
    const message = encodeURIComponent(waMatch[2].trim());
    return {
      action: `Preparing your WhatsApp message right away.`,
      url: `https://web.whatsapp.com/send?phone=${number}&text=${message}`,
      isBrowserAction: true,
    };
  }

  // 5. Search on Google: "Search [query]"
  const googleMatch = lowerCmd.match(/^search\s+(.+)$/);
  if (googleMatch && !lowerCmd.includes("on spotify")) {
    const query = encodeURIComponent(googleMatch[1].trim());
    return {
      action: `Searching Google for ${googleMatch[1]} for you.`,
      url: `https://www.google.com/search?q=${query}`,
      isBrowserAction: true,
    };
  }

  // 6. PC Control Simulation (Web Limited)
  if (lowerCmd.includes("shutdown") || lowerCmd.includes("shut down")) {
    return {
      action: "I understand you would like to shut down the system, however as a browser-based assistant I cannot access hardware power controls. Please use the physical power button.",
      isBrowserAction: true
    };
  }

  if (lowerCmd.includes("restart")) {
    return {
      action: "I understand you would like to restart the system, however browser applications cannot trigger hardware restarts. Please use the physical power controls.",
      isBrowserAction: true
    };
  }

  return { action: "", isBrowserAction: false };
}
