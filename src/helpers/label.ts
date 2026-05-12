import { Context } from "../types/context";
import { Label } from "../types/label";
import { GitHubPayload } from "../types/payload";

// cspell:disable
const COLORS = { default: "ededed", price: "1f883d" };
// cspell:enable

export async function listLabelsForRepo(context: Context): Promise<Label[]> {
  const payload = context.event.payload as GitHubPayload;

  return (await context.octokit.paginate(context.octokit.rest.issues.listLabelsForRepo, {
    owner: payload.repository.owner.login,
    repo: payload.repository.name,
    per_page: 100,
  })) as Label[];
}

export async function createLabel(
  context: Context,
  name: string,
  labelType = "default" as keyof typeof COLORS
): Promise<void> {
  const payload = context.event.payload as GitHubPayload;
  try {
    await context.octokit.rest.issues.createLabel({
      owner: payload.repository.owner.login,
      repo: payload.repository.name,
      name,
      color: COLORS[labelType],
    });
  } catch (err: unknown) {
    if (isLabelAlreadyExistsError(err)) {
      context.logger.info("Label already exists, skipping creation", { name });
      return;
    }
    throw err;
  }
}

function isLabelAlreadyExistsError(err: unknown) {
  const error = err as {
    status?: number;
    response?: {
      data?: {
        errors?: { resource?: string; code?: string; field?: string }[];
      };
    };
  };

  return (
    error.status === 422 &&
    !!error.response?.data?.errors?.some(
      (item) => item.resource === "Label" && item.code === "already_exists" && item.field === "name"
    )
  );
}
