export type ClientErrorEvent = {
  errorType: string;
  requestId?: string;
  route: string;
};

export type ClientErrorReporter = (event: ClientErrorEvent) => void;

let reporter: ClientErrorReporter = (event) => {
  if (process.env.NODE_ENV === "development") {
    console.error("Storefront boundary error", event);
  }
};

export function setClientErrorReporter(next: ClientErrorReporter): void {
  reporter = next;
}

export function reportClientError(event: ClientErrorEvent): void {
  reporter({
    errorType: event.errorType,
    ...(event.requestId ? { requestId: event.requestId } : {}),
    route: event.route,
  });
}
