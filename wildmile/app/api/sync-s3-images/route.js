import { syncNewImagesFromS3 } from '../../../app/actions/CameratrapActions';
import { NextResponse } from 'next/server';
import { requireRoleOrJobSecret, CAMERA_ADMIN_ROLES } from 'lib/apiAuth';

export async function GET() {
  const { response } = await requireRoleOrJobSecret(CAMERA_ADMIN_ROLES);
  if (response) return response;

  try {
    const result = await syncNewImagesFromS3();
    return NextResponse.json(result);
  } catch (error) {
    console.error('Error syncing S3 images:', error);
    return NextResponse.json({ error: 'Failed to sync S3 images' }, { status: 500 });
  }
}

export async function POST() {
  // Keep the POST method for programmatic access
  return GET();
}
