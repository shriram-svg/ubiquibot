import { createLabel, listLabelsForRepo } from "./label";
import { Context } from "../types/context";

function createContext() {
  const listLabelsForRepoMock = jest.fn();
  const createLabelMock = jest.fn();
  const paginate = jest.fn();
  const info = jest.fn();

  const context = {
    event: {
      payload: {
        repository: {
          owner: { login: "ubiquity" },
          name: "devpool-directory-ui",
        },
      },
    },
    octokit: {
      paginate,
      rest: {
        issues: {
          listLabelsForRepo: listLabelsForRepoMock,
          createLabel: createLabelMock,
        },
      },
    },
    logger: {
      info,
    },
  } as unknown as Context;

  return { context, createLabelMock, info, listLabelsForRepoMock, paginate };
}

describe("label helpers", () => {
  test("lists all repository labels through pagination", async () => {
    const { context, listLabelsForRepoMock, paginate } = createContext();
    paginate.mockResolvedValue([{ name: "Time: <1 Hour" }, { name: "Priority: 2 (Medium)" }]);

    await expect(listLabelsForRepo(context)).resolves.toEqual([
      { name: "Time: <1 Hour" },
      { name: "Priority: 2 (Medium)" },
    ]);

    expect(paginate).toHaveBeenCalledWith(listLabelsForRepoMock, {
      owner: "ubiquity",
      repo: "devpool-directory-ui",
      per_page: 100,
    });
  });

  test("creates labels with the configured color", async () => {
    const { context, createLabelMock } = createContext();

    await createLabel(context, "Price: 200 USD", "price");

    expect(createLabelMock).toHaveBeenCalledWith({
      owner: "ubiquity",
      repo: "devpool-directory-ui",
      name: "Price: 200 USD",
      color: "1f883d",
    });
  });

  test("ignores GitHub duplicate-label errors", async () => {
    const { context, createLabelMock, info } = createContext();
    createLabelMock.mockRejectedValue({
      status: 422,
      response: {
        data: {
          errors: [{ resource: "Label", code: "already_exists", field: "name" }],
        },
      },
    });

    await expect(createLabel(context, "Priority: 2 (Medium)")).resolves.toBeUndefined();
    expect(info).toHaveBeenCalledWith("Label already exists, skipping creation", {
      name: "Priority: 2 (Medium)",
    });
  });

  test("rethrows non-duplicate label creation errors", async () => {
    const { context, createLabelMock } = createContext();
    const error = { status: 500 };
    createLabelMock.mockRejectedValue(error);

    await expect(createLabel(context, "Priority: 2 (Medium)")).rejects.toBe(error);
  });
});
