import net from "net";

export const MAIL_PORT = 2525;

/** Points the app at the sink below, so a test run can never send real email. */
export const MAIL_ENV = {
  SMTP_HOST: "127.0.0.1",
  SMTP_PORT: String(MAIL_PORT),
  SMTP_USER: "e2e@example.com",
  SMTP_PASSWORD: "e2e-only",
};

/** A mail server that accepts every message and delivers none of them. */
export async function startMailSink() {
  const messages: string[] = [];
  const sockets = new Set<net.Socket>();
  const server = net.createServer((socket) => {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
    socket.on("error", () => socket.destroy());
    socket.write("220 mail-sink\r\n");

    let buffer = "";
    let inMessage = false;
    socket.on("data", (chunk) => {
      buffer += chunk.toString("utf8");
      for (;;) {
        const end = inMessage ? "\r\n.\r\n" : "\r\n";
        const at = buffer.indexOf(end);
        if (at < 0) return;
        const text = buffer.slice(0, at);
        buffer = buffer.slice(at + end.length);
        if (inMessage) {
          messages.push(text);
          inMessage = false;
          socket.write("250 OK\r\n");
        } else if (/^EHLO/i.test(text)) socket.write("250-mail-sink\r\n250 AUTH PLAIN\r\n");
        else if (/^AUTH/i.test(text)) socket.write("235 OK\r\n");
        else if (/^DATA/i.test(text)) {
          inMessage = true;
          socket.write("354 Go ahead\r\n");
        } else if (/^QUIT/i.test(text)) socket.end("221 Bye\r\n");
        else socket.write("250 OK\r\n");
      }
    });
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(MAIL_PORT, "127.0.0.1", resolve);
  });

  return {
    messages,
    stop: () =>
      new Promise<void>((resolve) => {
        sockets.forEach((socket) => socket.destroy());
        server.close(() => resolve());
      }),
  };
}
