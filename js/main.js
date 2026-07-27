// 1. Initialize Supabase
const SUPABASE_URL = "https://btgceenzfsvyyttntbkg.supabase.co";
const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJ0Z2NlZW56ZnN2eXl0dG50YmtnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODUxMTQ2ODAsImV4cCI6MjEwMDY5MDY4MH0.WWvpOZth7cY_S7UbW88BubtN5jKv42eVumTxo7jE49E";

// Resend Configuration
const RESEND_API_KEY = "re_491dbrXN_Pi74v1XjAmh7HzKGvbYGv6SP"; // Replace with your Resend Key
const RECEIVER_EMAIL = "jorgenbacolodjr@gmail.com";

var supabase = window.supabase
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

document.addEventListener("DOMContentLoaded", async () => {
  const modal = document.getElementById("productModal");
  const closeModalBtn = document.getElementById("closeModalBtn");
  const inquiryForm = document.getElementById("inquiryForm");

  // Load dynamic products from Supabase
  await loadLandingProducts();

  // Header scroll effect
  window.addEventListener("scroll", () => {
    const header = document.querySelector("header");
    if (header) {
      if (window.scrollY > 50) {
        header.style.boxShadow = "0 4px 20px rgba(0, 0, 0, 0.1)";
      } else {
        header.style.boxShadow = "0 2px 10px rgba(0, 0, 0, 0.05)";
      }
    }
  });

  // Close modal function
  function closeModal() {
    if (modal) {
      modal.classList.remove("active");
      document.body.style.overflow = "auto";
    }
  }

  if (closeModalBtn) {
    closeModalBtn.addEventListener("click", closeModal);
  }

  window.addEventListener("click", (e) => {
    if (e.target === modal) {
      closeModal();
    }
  });

  // Handle Form Submission with Supabase
  if (inquiryForm) {
    inquiryForm.addEventListener("submit", async (event) => {
      event.preventDefault();

      const submitBtn = document.getElementById("submitBtn");
      submitBtn.disabled = true;
      submitBtn.textContent = "Sending...";

      const productName = document.getElementById("modalTitle").textContent;
      const productPrice = document.getElementById("modalPrice").textContent;
      const customerName = document.getElementById("userName").value;
      const customerEmail = document.getElementById("userEmail").value;
      const customerContact = document.getElementById("userContact").value;
      const customerFacebook = document.getElementById("userFacebook").value;

      try {
        if (!supabase) throw new Error("Supabase client is not loaded.");

        // Insert Inquiry into Supabase (Supabase Trigger will automatically send the email)
        const { error: dbError } = await supabase.from("inquiries").insert([
          {
            product_name: productName,
            product_price: productPrice,
            customer_name: customerName,
            customer_email: customerEmail,
            customer_contact: customerContact,
            customer_facebook: customerFacebook || null,
          },
        ]);

        if (dbError) throw dbError;

        // Reset form & close modal
        inquiryForm.reset();
        closeModal();

        // SweetAlert2 Success Popup
        Swal.fire({
          icon: "success",
          title: "Inquiry Sent!",
          text: `Thank you, ${customerName}! We have received your inquiry for "${productName}" and will contact you shortly.`,
          confirmButtonColor: "#0a4b7c",
        });
      } catch (err) {
        console.error("Error submitting inquiry:", err.message);

        Swal.fire({
          icon: "error",
          title: "Submission Failed",
          text: "Oops! Something went wrong while submitting your inquiry. Please try again.",
          confirmButtonColor: "#0a4b7c",
        });
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = "Send Inquiry";
      }
    });
  }
});

// Helper function to send email via Resend REST API
async function sendResendEmail(data) {
  try {
    const emailHtml = `
      <h2>New Inquiry - 4J Bacolod Alkaline Products</h2>
      <p><strong>Product:</strong> ${data.productName} (${data.productPrice})</p>
      <hr />
      <h3>Customer Contact Details:</h3>
      <ul>
        <li><strong>Name:</strong> ${data.customerName}</li>
        <li><strong>Email:</strong> ${data.customerEmail}</li>
        <li><strong>Contact Number:</strong> ${data.customerContact}</li>
        <li><strong>Facebook:</strong> ${data.customerFacebook}</li>
      </ul>
    `;

    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: "4J Bacolod Inquiries <onboarding@resend.dev>",
        to: [RECEIVER_EMAIL],
        subject: `New Inquiry from ${data.customerName} - ${data.productName}`,
        html: emailHtml,
      }),
    });
  } catch (err) {
    // Log silently without breaking the user experience
    console.warn(
      "Browser environment blocked direct Resend email dispatch:",
      err,
    );
  }
}

// Fetch & render products dynamically from Supabase database
async function loadLandingProducts() {
  const productGrid = document.querySelector(".product-grid");
  if (!productGrid) return;

  try {
    const { data: products, error } = await supabase
      .from("products")
      .select("*")
      .order("id", { ascending: true });

    if (error) throw error;

    if (!products || products.length === 0) {
      productGrid.innerHTML = `<p style="grid-column: 1/-1; text-align: center; color: var(--gray);">No products currently available.</p>`;
      return;
    }

    productGrid.innerHTML = products
      .map(
        (prod) => `
      <div class="product-card" 
           data-title="${escapeHtml(prod.title)}" 
           data-price="${escapeHtml(prod.price)}" 
           data-desc="${escapeHtml(prod.description)}" 
           data-img="${prod.image_url}">
        <img src="${prod.image_url}" alt="${escapeHtml(prod.title)}" class="product-img">
        <div class="product-info">
          <div class="product-title">${escapeHtml(prod.title)}</div>
          <p class="product-desc">${escapeHtml(prod.description)}</p>
          <div class="product-price-row">
            <span class="price">${escapeHtml(prod.price)}</span>
            <span class="badge">Click for Details</span>
          </div>
        </div>
      </div>`,
      )
      .join("");

    document.querySelectorAll(".product-card").forEach((card) => {
      card.addEventListener("click", () => {
        const title = card.getAttribute("data-title");
        const price = card.getAttribute("data-price");
        const desc = card.getAttribute("data-desc");
        const img = card.getAttribute("data-img");

        document.getElementById("modalTitle").textContent = title;
        document.getElementById("modalPrice").textContent = price;
        document.getElementById("modalDesc").textContent = desc;
        document.getElementById("modalImg").src = img;

        const modal = document.getElementById("productModal");
        modal.classList.add("active");
        document.body.style.overflow = "hidden";
      });
    });
  } catch (err) {
    console.error("Error loading products on landing page:", err);
    productGrid.innerHTML = `<p style="grid-column: 1/-1; text-align: center; color: red;">Failed to load products. Please refresh the page.</p>`;
  }
}

function escapeHtml(str) {
  if (!str) return "";
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
