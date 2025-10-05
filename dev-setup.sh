#!/bin/bash

# Development setup script for Confacts Journal

echo "🚀 Setting up Confacts Journal development environment..."

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js first."
    exit 1
fi

# Check if npm is installed
if ! command -v npm &> /dev/null; then
    echo "❌ npm is not installed. Please install npm first."
    exit 1
fi

echo "✅ Node.js and npm are installed"

# Install dependencies
echo "📦 Installing dependencies..."
npm install

if [ $? -eq 0 ]; then
    echo "✅ Dependencies installed successfully"
else
    echo "❌ Failed to install dependencies"
    exit 1
fi

# Create data directory if it doesn't exist
echo "📁 Creating data directories..."
mkdir -p data/entries

echo "✅ Data directories created"

# Create a sample entry
echo "📝 Creating sample entry..."
cp demo-entry.md data/entries/$(date +%Y-%m-%d).md

echo "✅ Sample entry created"

echo ""
echo "🎉 Setup complete! You can now run:"
echo "   npm run dev    # Start development server"
echo "   npm run build  # Build for production"
echo ""
echo "📖 Check README.md for more information"
