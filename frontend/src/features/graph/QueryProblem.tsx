import { Link } from "react-router";
import { ApiError, describeError } from "../../api/client";
import { Alert } from "../../components/ui/Alert";
import { useGraphId } from "./graphContext";

/** Plain-language explanation of a failed graph question, with advice where there is some. */
export function QueryProblem({
  error,
  accountQuestion = false,
}: {
  error: unknown;
  /** True when a 404 means "that account is not in this graph". */
  accountQuestion?: boolean;
}) {
  const graphId = useGraphId();
  if (error instanceof ApiError) {
    if (error.errorCode === "QUERY_LIMIT_EXCEEDED") {
      return (
        <Alert tone="warn">
          This question covers more transactions than can be answered at once.
          Narrow the time window and try again.{" "}
          <Link to={`/graphs/${graphId}/timeline`}>
            Choose a window on the timeline
          </Link>
        </Alert>
      );
    }
    if (error.status === 404) {
      return (
        <Alert tone="error">
          {accountQuestion
            ? "That account is not in this graph for the chosen time window. Check the spelling: account ids are case-sensitive."
            : "This graph does not exist."}
        </Alert>
      );
    }
    if (error.status === 403) {
      return (
        <Alert tone="error">You do not have permission to see this.</Alert>
      );
    }
  }
  return <Alert tone="error">{describeError(error)}</Alert>;
}
