import React from 'react';

const Footer = () => {
  return (
    <footer style={{ 
      textAlign: 'center', 
      padding: '20px', 
      backgroundColor: '#f8f9fa', 
      color: '#6c757d',
      marginTop: 'auto'
    }}>
      <p>&copy; {new Date().getFullYear()} Книжковий Онлайн-Магазин. Всі права захищені.</p>
    </footer>
  );
};

export default Footer;