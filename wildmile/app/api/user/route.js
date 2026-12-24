import { NextResponse } from "next/server";
import { getSession } from "lib/getSession";
import { createUser, findUserByEmail, updateUserByEmail } from "lib/db/user";
import userValidationSchema from "validation/user";
// import dbConnect from "lib/db/setup";

// The fields of a user document that go back to that user, the same ones GET
// returns. The document itself also holds the password hash and reset tokens.
function toResponseUser(user) {
  const { email, ranger, admin, profile, roles, _id } = user;
  return {
    email,
    ranger: ranger || false,
    admin: admin || false,
    profile,
    roles,
    _id,
  };
}

export async function GET() {
  try {
    // await dbConnect();
    const user = await getSession();
    if (!user) {
      return NextResponse.json({});
    }

    const { email, ranger, admin, profile, _id, roles } = user;
    return NextResponse.json({
      user: {
        email,
        ranger: ranger || false,
        admin: admin || false,
        profile,
        roles,
        _id,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    // await dbConnect();
    const data = await request.json();
    await userValidationSchema.validate(data, { abortEarly: false });

    if (await findUserByEmail(data.email)) {
      return NextResponse.json(
        { error: "Email already exists" },
        { status: 409 }
      );
    }

    const user = await createUser(data);
    return NextResponse.json({ user: toResponseUser(user) }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
}

export async function PUT(request) {
  try {
    // await dbConnect();
    const user = await getSession();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const data = await request.json();
    const { email, password, name, location, picture } = data;

    const updatedUser = await updateUserByEmail(user.email, {
      email,
      password,
      profile: { name, location, picture },
    });

    return NextResponse.json({ user: toResponseUser(updatedUser) });
  } catch (error) {
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
