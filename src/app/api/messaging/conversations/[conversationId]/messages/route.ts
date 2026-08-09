import { NextRequest, NextResponse } from 'next/server';

const EXPRESS_SERVER = process.env.NEXT_PUBLIC_EXPRESS_SERVER || 'http://localhost:3001';

async function proxyRequest(req: NextRequest, path: string) {
  const token = req.headers.get('authorization');
  const url = `${EXPRESS_SERVER}/api${path}${req.nextUrl.search}`;
  
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
  };
  
  if (token) {
    headers['Authorization'] = token;
  }

  const response = await fetch(url, {
    method: req.method,
    headers,
    body: req.method !== 'GET' && req.method !== 'HEAD' ? await req.text() : undefined,
  });

  const data = await response.json();
  return NextResponse.json(data, { status: response.status });
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ conversationId: string }> }) {
  const { conversationId } = await params;
  return proxyRequest(req, `/conversations/${conversationId}/messages`);
}