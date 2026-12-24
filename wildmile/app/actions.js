"use server";
import {
  createProject,
  createSection,
  updateOrInsertModules,
  deleteModules,
} from "/lib/db/projects";
import Project from "models/Project";
import User from "models/User";
import { authorize, refusalJson, PLANT_MANAGER_ROLES } from "lib/apiAuth";
import { cleanObject } from "lib/utils";
// To Insert Modules
export async function insertModules(formData) {
  // Projects, sections and modules are planting data: changing them needs a
  // plant role. These actions return JSON strings, so a refusal is one too.
  const auth = await authorize(PLANT_MANAGER_ROLES);
  if (!auth.ok) return refusalJson(auth);
  const session = auth.session;

  console.log("Data:", formData);
  const rawFormData = {
    model: formData.model,
    flipped: formData.flipped,
    island_name: formData.island_name,
    locationCode: formData.locationCode,
    notes: formData.notes,
    orientation: formData.orientation,
    project_name: formData.projectName,
    section_name: formData.sectionName,
    shape: formData.shape,
    tag: formData.tag,
    tags: formData.tags,
    creator: session._id,
  };
  const result = await updateOrInsertModules(rawFormData, formData.locations);

  console.log("Result: newEditSection", result);
  return JSON.stringify(result);
}

// To Delete Modules
export async function removeModules(formData) {
  const auth = await authorize(PLANT_MANAGER_ROLES);
  if (!auth.ok) return refusalJson(auth);

  console.log("Data:", formData);
  const rawFormData = {
    project_name: formData.projectName,
    section_name: formData.sectionName,
  };
  const result = await deleteModules(rawFormData, formData.locations);

  console.log("Result: removeModules", result);
  return JSON.stringify(result);
}

// To Load Modules
export async function LoadMods() {
  const pathname = usePathname();
  const searchParams = useSearchParams("");
  const mods = searchParams.get("");
  return fetch(`${pathname}/edit`)
    .then((response) => response.json())
    .catch((error) => console.error("Error:", error));
}

// To Load Projects
export async function getProject(projectName) {
  const result = await Project.findOne({ name: projectName }, [
    "-createdAt",
    "-updatedAt",
    "-__v",
  ])
    .lean()
    .exec();
  console.log("Result:", result);
  return JSON.stringify(result);
}
// To Add or Edit Project
//TODO Allow to Edit project
export async function newEditProject(formData) {
  const auth = await authorize(PLANT_MANAGER_ROLES);
  if (!auth.ok) return refusalJson(auth);
  const session = auth.session;

  console.log("newEditProject:", formData);
  const rawFormData = {
    name: formData.name,
    description: formData.description,
    notes: formData.notes,
    authorizedUsers: formData.authorizedUsers,
    creator: session._id,
    location: formData.location,
    locationBoundry: formData.locationBoundry,
    authorizedUsers: formData.authorizedUsers,
  };
  const cleanedFormData = cleanObject(rawFormData);

  console.log("Raw Form Data:", cleanedFormData);
  const result = await createProject(cleanedFormData);
  return result;
}

export async function newEditSection(formData) {
  const auth = await authorize(PLANT_MANAGER_ROLES);
  if (!auth.ok) return refusalJson(auth);
  const session = auth.session;

  console.log("newEditSection:", formData);

  try {
    const rawFormData = {
      name: formData.name,
      description: formData.description,
      notes: formData.notes,
      size: formData.size,
      project_name: formData.project_name,
      authorizedUsers: formData.authorizedUsers,

      creator: session._id,
    };
    console.log("Raw Form Data:", rawFormData);
    const result = await createSection(rawFormData);
    console.log("Result: newEditSection", result);
    return result;
  } catch (error) {
    console.error("Error creating section:", error);
    throw error;
  }
}

// To Load Plants
import { getAllPlants } from "/lib/db/plants";

export async function PlantHandler() {
  try {
    const raw_result = await getAllPlants();

    const result = await JSON.parse(rawResult);
    console.log("Result:", result);

    //   if (result.success === true) {
    //     console.log("success");
    // setNewModules(result.data);

    return result;
  } catch (error) {
    console.error("Error submitting form:", error);
    // Handle the error as needed
  }
}
