import { PrismaClient } from '@prisma/client';
import { hash } from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
    console.log('🌱 Seeding AutoCraft database...');

    // ─── Users ────────────────────────────────────────────────
    const passwordHash = await hash('admin123', 12);

    const admin = await prisma.user.upsert({
        where: { email: 'admin@autocraft.dev' },
        update: {},
        create: {
            email: 'admin@autocraft.dev',
            name: 'Admin User',
            passwordHash,
            role: 'ADMIN',
        },
    });

    const qaLead = await prisma.user.upsert({
        where: { email: 'qa.lead@autocraft.dev' },
        update: {},
        create: {
            email: 'qa.lead@autocraft.dev',
            name: 'QA Lead',
            passwordHash,
            role: 'QA_LEAD',
        },
    });

    const qaEngineer = await prisma.user.upsert({
        where: { email: 'qa.engineer@autocraft.dev' },
        update: {},
        create: {
            email: 'qa.engineer@autocraft.dev',
            name: 'QA Engineer',
            passwordHash,
            role: 'QA_ENGINEER',
        },
    });

    const reviewer = await prisma.user.upsert({
        where: { email: 'reviewer@autocraft.dev' },
        update: {},
        create: {
            email: 'reviewer@autocraft.dev',
            name: 'Reviewer',
            passwordHash,
            role: 'REVIEWER',
        },
    });

    console.log('✅ Users created');

    // ─── Sample Project ───────────────────────────────────────
    const project = await prisma.project.upsert({
        where: { id: 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d' },
        update: {},
        create: {
            id: 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
            name: 'E-Commerce Registration Module',
            description: 'AI-powered test automation for user registration flow covering email signup, social login, OTP verification, and profile setup.',
            ownerId: admin.id,
            decisionPath: 'URL_AVAILABLE',
            settings: {
                create: {
                    aiProvider: 'mock',
                    enablePageObjects: true,
                    enableBVA: true,
                    enableNegative: true,
                    enableRequiredFields: true,
                    enableErrorBundling: true,
                    appUrl: 'https://staging.ecommerce-demo.com',
                    pages: ['/register', '/login', '/profile', '/verify-email'],
                },
            },
        },
    });

    console.log('✅ Sample project created');

    // ─── Sample Intake Items ──────────────────────────────────
    await prisma.intakeItem.upsert({
        where: { id: 'b2c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e' },
        update: {},
        create: {
            id: 'b2c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e',
            projectId: project.id,
            sourceType: 'SRS',
            title: 'User Registration SRS',
            rawContent: `# Software Requirements Specification: User Registration Module

## 1. Introduction
This document outlines the requirements for the user registration module of the e-commerce platform.

## 2. Functional Requirements

### 2.1 Email Registration
Users shall be able to register using their email address and a password.
- Email must be valid and unique
- Password must meet strength requirements

### 2.2 Password Strength
- Minimum 8 characters
- At least one uppercase letter
- At least one number
- At least one special character (!@#$%^&*)

### 2.3 Email Verification
- System sends OTP to registered email
- OTP valid for 10 minutes
- Max 3 resend attempts per hour

### 2.4 Social Login
- Google OAuth2 integration
- GitHub OAuth2 integration
- Auto-create account on first social login

### 2.5 Profile Setup
After registration:
- Display name (required)
- Avatar upload (optional)
- Notification preferences

### 2.6 Terms of Service
- Must accept ToS before completing registration
- Link to full ToS document
- Checkbox must be manually checked

### 2.7 Security
- CAPTCHA on registration form
- Rate limiting: max 5 attempts per IP per minute
- Account lockout after 5 failed login attempts`,
            status: 'normalized',
        },
    });

    await prisma.intakeItem.upsert({
        where: { id: 'c3d4e5f6-a7b8-4c9d-0e1f-2a3b4c5d6e7f' },
        update: {},
        create: {
            id: 'c3d4e5f6-a7b8-4c9d-0e1f-2a3b4c5d6e7f',
            projectId: project.id,
            sourceType: 'JIRA',
            title: 'JIRA: Registration Flow Tickets',
            rawContent: JSON.stringify({
                tickets: [
                    { key: 'REG-101', summary: 'Implement email registration form', type: 'Story', priority: 'High', description: 'Create the registration form with email, password, confirm password fields.' },
                    { key: 'REG-102', summary: 'Add password strength meter', type: 'Story', priority: 'Medium', description: 'Visual password strength indicator below password field.' },
                    { key: 'REG-103', summary: 'Implement OTP verification', type: 'Story', priority: 'High', description: 'Send and verify OTP for email confirmation.' },
                    { key: 'REG-104', summary: 'Google OAuth integration', type: 'Story', priority: 'Medium', description: 'Allow users to sign up with Google account.' },
                    { key: 'REG-105', summary: 'Add CAPTCHA protection', type: 'Task', priority: 'High', description: 'Integrate reCAPTCHA v3 on registration form.' },
                ],
            }, null, 2),
            status: 'pending',
        },
    });

    console.log('✅ Sample intake items created');

    // ─── Sample Requirements ──────────────────────────────────
    const reqs = [
        { id: 'd4e5f6a7-b8c9-4d0e-1f2a-3b4c5d6e7f80', code: 'REQ-001', title: 'Email Registration', description: 'Users can register with email and password with proper validation.', priority: 'high' },
        { id: 'e5f6a7b8-c9d0-4e1f-2a3b-4c5d6e7f8091', code: 'REQ-002', title: 'Email Verification', description: 'OTP-based email verification within 10-minute window.', priority: 'high' },
        { id: 'f6a7b8c9-d0e1-4f2a-3b4c-5d6e7f809102', code: 'REQ-003', title: 'Social Login', description: 'Google and GitHub OAuth2 registration support.', priority: 'medium' },
        { id: 'a7b8c9d0-e1f2-4a3b-4c5d-6e7f80910213', code: 'REQ-004', title: 'Password Strength', description: 'Enforce minimum 8 chars, uppercase, number, special character.', priority: 'high' },
        { id: 'b8c9d0e1-f2a3-4b4c-5d6e-7f8091021324', code: 'REQ-005', title: 'Terms Acceptance', description: 'Mandatory ToS acceptance before registration completion.', priority: 'high' },
    ];

    for (const req of reqs) {
        await prisma.requirement.upsert({
            where: { id: req.id },
            update: {},
            create: { ...req, projectId: project.id },
        });
    }

    console.log('✅ Sample requirements created');

    // ─── Workflow State ───────────────────────────────────────
    const workflowState = await prisma.workflowState.upsert({
        where: { projectId: project.id },
        update: {},
        create: {
            projectId: project.id,
            decisionPath: 'URL_AVAILABLE',
            currentPhase: 'intake',
        },
    });

    const workflowNodes = [
        { nodeType: 'source', label: 'Input Sources', status: 'COMPLETED' as const, position: { x: 250, y: 0 } },
        { nodeType: 'process', label: 'Normalize & De-noise', status: 'COMPLETED' as const, position: { x: 250, y: 100 } },
        { nodeType: 'process', label: 'Generate DOU', status: 'WAITING_REVIEW' as const, position: { x: 250, y: 200 } },
        { nodeType: 'process', label: 'Review DOU', status: 'PENDING' as const, position: { x: 250, y: 300 } },
        { nodeType: 'process', label: 'Generate Test Plan', status: 'PENDING' as const, position: { x: 250, y: 400 } },
        { nodeType: 'decision', label: 'URL Available?', status: 'PENDING' as const, position: { x: 250, y: 500 } },
        { nodeType: 'mcp', label: 'Playwright MCP: UI Inventory', status: 'PENDING' as const, position: { x: 100, y: 620 } },
        { nodeType: 'process', label: 'Generate Scenarios', status: 'PENDING' as const, position: { x: 100, y: 730 } },
        { nodeType: 'process', label: 'Generate Test Cases', status: 'PENDING' as const, position: { x: 100, y: 930 } },
        { nodeType: 'mcp', label: 'Extract Locators', status: 'PENDING' as const, position: { x: 100, y: 1130 } },
        { nodeType: 'process', label: 'Generate Playwright Tests', status: 'PENDING' as const, position: { x: 100, y: 1230 } },
        { nodeType: 'process', label: 'Classify Suites', status: 'PENDING' as const, position: { x: 250, y: 1450 } },
        { nodeType: 'terminal', label: 'Execute / Export', status: 'PENDING' as const, position: { x: 250, y: 1650 } },
    ];

    for (const node of workflowNodes) {
        await prisma.workflowNode.create({
            data: {
                workflowStateId: workflowState.id,
                ...node,
                position: node.position,
            },
        });
    }

    console.log('✅ Workflow state created');
    console.log('');
    console.log('🎉 Seed complete! Login credentials:');
    console.log('   admin@autocraft.dev / admin123');
    console.log('   qa.lead@autocraft.dev / admin123');
    console.log('   qa.engineer@autocraft.dev / admin123');
    console.log('   reviewer@autocraft.dev / admin123');
}

main()
    .catch((e) => {
        console.error('❌ Seed failed:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
